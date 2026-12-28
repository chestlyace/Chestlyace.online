import { describe, expect, it } from "vitest";
import {
  badgeNameFrom,
  changedFields,
  communityBody,
  communityFormFromRow,
  communityProblems,
  creativesEventFromRow,
  emptyCommunityEvent,
  formBadge,
  fromCreatives,
  isFrenchPlace,
  keptForm,
  newPerson,
  newScreen,
  removedBySaving,
  settingsBody,
  settingsFormFromRow,
  settingsProblems,
  withCertificatePicture,
  withPart,
  withPictures,
  withTitle,
  type CommunityForm,
} from "./communityForm";
import type { AdminRow } from "./config";
import { communityEventSchema, communitySettingsSchema } from "./schemas";

const url = (name: string) =>
  `https://res.cloudinary.com/demo/image/upload/${name}.jpg`;
const size = (name: string) => ({ url: url(name), width: 1200, height: 800 });
const follow = { slug: true, badgeName: true };

const form = (over: Partial<CommunityForm> = {}): CommunityForm => ({
  ...emptyCommunityEvent(),
  title: "Example Meetup",
  slug: "example-meetup",
  startDate: "2026-03-07",
  ...over,
});

const row: AdminRow = {
  id: 7,
  title: "Example Meetup",
  slug: "example-meetup",
  badgeName: "Example",
  badgeNote: null,
  role: "Volunteer",
  part: "speaker",
  partFr: "Intervenant",
  startDate: "2026-03-07",
  endDate: null,
  dateLabel: null,
  place: "Example City",
  photoEventId: null,
  badgeStyle: 3,
  badgeImage: null,
  screens: [
    {
      ...size("one"),
      focusX: 0.2,
      focusY: 0.7,
      focusSize: 0.4,
      alt: "A room",
      altFr: "Une salle",
      quote: "Hello",
      quoteSource: "Example Person",
      wall: "close",
    },
  ],
  videoUrl: null,
  videoLine: null,
  videoPoster: null,
  story: "One day.",
  people: [
    {
      id: "p1",
      name: "Example Person",
      agreed: false,
      photo: { ...size("face"), alt: "Smiling" },
    },
  ],
  certificate: {
    ...size("paper"),
    title: "Certificate of Participation",
    as: "volunteer",
    asFr: "bénévole",
    issuer: "Example Meetup",
    word: { x: 0.5, y: 0.6, width: 0.12, height: 0.04 },
    shown: false,
  },
  isPublished: false,
  translations: { fr: { title: "Rencontre exemple" } },
};

describe("the event form", () => {
  it("gives back what it was given", () => {
    const body = communityBody(communityFormFromRow(row));
    const { id, ...stored } = row;
    void id;
    expect(body).toEqual(stored);
    expect(communityEventSchema.parse(body)).toMatchObject(stored);
  });

  it("keeps the wall's faces and where a picture is placed", () => {
    const wallFaces = [
      { x: 0.2, y: 0.4, size: 0.45 },
      { x: 0.8, y: 0.4, size: 0.3 },
    ];
    const screen = { ...size("one"), focusX: 0.6, focusY: 0.6, alt: "" };
    const placed = { ...screen, viewX: 0, viewY: 0.42, wallFaces };
    const stored = communityFormFromRow({ ...row, screens: [placed] });
    expect(communityBody(stored).screens).toEqual([placed]);
    expect(
      communityEventSchema.parse(communityBody(stored)).screens,
    ).toMatchObject([placed]);

    // Turned off, the faces stay in the form and are not sent.
    stored.screens[0].wall = "";
    expect(stored.screens[0].wallFaces).toEqual(wallFaces);
    expect(communityBody(stored).screens).toEqual([
      { ...screen, viewX: 0, viewY: 0.42 },
    ]);
    // No face tapped yet is nothing on the wall.
    stored.screens[0] = { ...stored.screens[0], wall: "faces", wallFaces: [] };
    expect(communityBody(stored).screens).toEqual([
      { ...screen, viewX: 0, viewY: 0.42 },
    ]);
  });

  it("saves a draft with only a name and a date", () => {
    expect(communityProblems(form())).toEqual({});
    expect(emptyCommunityEvent().isPublished).toBe(false);
  });

  it("starts everyone as not agreed, and reads only true as a yes", () => {
    expect(newPerson().agreed).toBe(false);
    expect(newPerson({ name: "Example Person", agreed: "yes" }).agreed).toBe(
      false,
    );
  });

  it("sends the exact day or the date in words, not both", () => {
    const both = form({ endDate: "2026-03-08", dateLabel: "2019 or 2020" });
    expect(communityBody(both)).toMatchObject({
      startDate: "2026-03-07",
      dateLabel: null,
    });
    expect(communityBody({ ...both, undated: true })).toMatchObject({
      startDate: null,
      endDate: null,
      dateLabel: "2019 or 2020",
    });
  });

  it("leaves out a part that is off, says so, and keeps it in the form", () => {
    const off = communityFormFromRow(row);
    off.have = {
      photos: false,
      video: false,
      story: false,
      people: true,
      certificate: true,
    };
    expect(removedBySaving(off)).toBe("1 photo and the story");
    expect(communityBody(off)).toMatchObject({ screens: [], story: null });
    expect(off.screens).toHaveLength(1);
    expect(removedBySaving(communityFormFromRow(row))).toBeNull();
  });

  it("sends a quote only while the photo shows one", () => {
    const quoted = communityFormFromRow(row);
    quoted.screens[0].isQuote = false;
    const [screen] = communityBody(quoted).screens as object[];
    expect(screen).not.toHaveProperty("quote");
    expect(screen).not.toHaveProperty("quoteSource");
  });

  it("sends only what changed", () => {
    const before = communityFormFromRow(row);
    const after = { ...before, place: "Another City" };
    expect(changedFields(communityBody(after), communityBody(before))).toEqual({
      place: "Another City",
    });
  });

  it("takes what the server kept without renaming the rows on screen", () => {
    const sent = communityFormFromRow({
      ...row,
      people: [{ name: "Example Person", agreed: true }],
    });
    const kept = keptForm(row, sent);
    expect(kept.people[0]).toMatchObject({ id: "p1", key: sent.people[0].key });
    expect(kept.screens[0].key).toBe(sent.screens[0].key);
  });
});

describe("problems", () => {
  const bare = () => newScreen(size("one"));

  it("puts each one where it is", () => {
    const found = communityProblems(
      form({
        title: "",
        have: {
          photos: true,
          video: true,
          story: false,
          people: true,
          certificate: true,
        },
        screens: [bare(), { ...bare(), heading: "x".repeat(81) }],
        videoUrl: "https://example.com/video",
        people: [newPerson()],
        french: { ...emptyCommunityEvent().french, badgeName: "x".repeat(29) },
      }),
    );
    expect(Object.keys(found).sort()).toEqual([
      "fr:badgeName",
      "people.0.name",
      "screens.1.heading",
      "title",
      "videoUrl",
    ]);
    expect(isFrenchPlace("fr:badgeName")).toBe(true);
    expect(isFrenchPlace("screens.0.altFr")).toBe(true);
    expect(isFrenchPlace("screens.0.alt")).toBe(false);
  });

  it("asks for a date, under the field that is showing", () => {
    expect(communityProblems(form({ startDate: "" }))).toHaveProperty(
      "startDate",
    );
    expect(
      Object.keys(communityProblems(form({ startDate: "", undated: true }))),
    ).toEqual(["dateLabel"]);
  });

  it("asks for more before publishing", () => {
    expect(
      Object.keys(communityProblems(form({ isPublished: true }))).sort(),
    ).toEqual(["badgeName", "isPublished", "role"]);
    const ready = form({
      isPublished: true,
      badgeName: "Example",
      role: "Volunteer",
      have: {
        photos: true,
        video: false,
        story: false,
        people: true,
        certificate: true,
      },
      screens: [bare()],
      people: [{ ...newPerson(), name: "Example Person", photo: size("face") }],
    });
    expect(Object.keys(communityProblems(ready)).sort()).toEqual([
      "people.0.photo.alt",
      "screens.0.alt",
    ]);
    // How I took part is enough without what I did.
    for (const [part, problems] of [
      ["attendee", []],
      [null, ["role"]],
    ] as const)
      expect(
        Object.keys(
          communityProblems({
            ...ready,
            role: "",
            part,
            have: { ...ready.have, photos: false, people: false, story: true },
            story: "One day.",
          }),
        ),
      ).toEqual(problems);
  });
});

describe("the ribbon", () => {
  it("starts off, shows on the badge at once and keeps its French with its word", () => {
    expect(emptyCommunityEvent().part).toBeNull();
    const speaker = communityFormFromRow(row);
    expect(formBadge(speaker, "en").ribbon?.text).toBe("Speaker");
    expect(formBadge(speaker, "fr").ribbon?.text).toBe("Intervenant");
    expect(withPart(speaker, "speaker")).toBe(speaker);
    const volunteer = withPart(speaker, "volunteer");
    expect(formBadge(volunteer, "fr").ribbon?.text).toBe("Bénévole");
    expect(communityBody(volunteer)).toMatchObject({
      part: "volunteer",
      partFr: null,
    });
    expect(formBadge(withPart(speaker, null), "en").ribbon).toBeNull();
  });

  it("says where French that is too long is", () => {
    const long = form({ part: "speaker", partFr: "x".repeat(17) });
    expect(Object.keys(communityProblems(long))).toEqual(["partFr"]);
    expect(isFrenchPlace("partFr")).toBe(true);
  });
});

describe("the certificate", () => {
  const stored = () => communityFormFromRow(row);

  it("is sent as null when its part is off, and leaving it out is said", () => {
    const off = stored();
    off.have.certificate = false;
    expect(communityBody(off).certificate).toBeNull();
    expect(off.certificate?.title).toBe("Certificate of Participation");
    expect(removedBySaving(off)).toContain("the certificate");
    expect(removedBySaving(stored())).toBeNull();
    // On, with nothing chosen yet.
    expect(
      communityBody({ ...stored(), certificate: null }).certificate,
    ).toBeNull();
  });

  it("shows a new one, and never fills `as` from the ribbon", () => {
    const fresh = withCertificatePicture(null, size("new"));
    expect(fresh).toMatchObject({ shown: true, as: "", title: "", word: null });
    expect(
      communityBody({ ...stored(), part: "speaker", certificate: fresh })
        .certificate,
    ).toEqual({ ...size("new"), title: "", shown: true });
  });

  it("keeps its words with another picture, and the circle with the same paper", () => {
    const { certificate } = stored();
    const again = withCertificatePicture(certificate, {
      url: url("again"),
      width: 600,
      height: 400,
    });
    expect(again).toMatchObject({ as: "volunteer", shown: false });
    expect(again.word).toEqual(certificate!.word);
    const other = { url: url("tall"), width: 800, height: 1200 };
    expect(withCertificatePicture(certificate, other).word).toBeNull();
  });

  it("says where a problem is", () => {
    const bad = stored();
    bad.certificate = { ...bad.certificate!, title: "", asFr: "x".repeat(31) };
    const problems = communityProblems(bad);
    expect(Object.keys(problems).sort()).toEqual([
      "certificate.asFr",
      "certificate.title",
    ]);
    expect(isFrenchPlace("certificate.asFr")).toBe(true);
    expect(isFrenchPlace("certificate.title")).toBe(false);
  });
});

describe("the title", () => {
  it("fills the address and the badge until they are typed", () => {
    const next = withTitle(emptyCommunityEvent(), "Example Meetup", follow);
    expect(next).toMatchObject({
      slug: "example-meetup",
      badgeName: "Example Meetup",
    });
    expect(
      withTitle(next, "Other", { slug: false, badgeName: false }),
    ).toMatchObject({ slug: "example-meetup", badgeName: "Example Meetup" });
  });

  it("fits the badge, on a whole word", () => {
    expect(badgeNameFrom("Example Developers Conference 2026")).toBe(
      "Example Developers",
    );
    expect(badgeNameFrom("x".repeat(40))).toHaveLength(28);
  });
});

describe("starting from a Creatives event", () => {
  const event = creativesEventFromRow({
    id: 4,
    title: "Example Conference",
    eventDate: "2026-05-02",
    place: "Example City",
    role: "Event photographer",
    coverUrl: url("cover"),
    coverWidth: 1600,
    coverHeight: 900,
    coverAlt: "The stage",
    images: [
      { ...size("cover"), alt: "The stage again" },
      {
        ...size("one"),
        alt: "A room",
        caption: "Day one",
        captionFr: "Jour un",
      },
      ...Array.from({ length: 35 }, (_, i) => ({ ...size(`n${i}`), alt: "" })),
    ],
    isPublished: false,
    translations: { fr: { title: "Conférence", coverAlt: "La scène" } },
  });

  it("offers the cover first and each picture once", () => {
    expect(event.pictures).toHaveLength(37);
    expect(event.pictures[0]).toMatchObject({
      url: url("cover"),
      alt: "The stage",
      altFr: "La scène",
    });
  });

  it("fills only what is empty, and links the event", () => {
    const filled = fromCreatives(emptyCommunityEvent(), event, follow);
    expect(filled).toMatchObject({
      photoEventId: 4,
      title: "Example Conference",
      slug: "example-conference",
      startDate: "2026-05-02",
      role: "Event photographer",
      french: { title: "Conférence" },
    });
    const mine = fromCreatives(form({ role: "Speaker" }), event, follow);
    expect(mine).toMatchObject({
      title: "Example Meetup",
      slug: "example-meetup",
      startDate: "2026-03-07",
      role: "Speaker",
      place: "Example City",
      // Its French is of another title.
      french: { title: "" },
    });
  });

  it("copies the words, skips what is here, and stops at 30", () => {
    const [, one] = event.pictures;
    const first = withPictures(form(), [one]);
    expect(first.have.photos).toBe(true);
    expect(first.screens[0]).toMatchObject({
      alt: "A room",
      line: "Day one",
      lineFr: "Jour un",
      focusX: 0.5,
    });
    expect(withPictures(first, [one])).toBe(first);
    const all = withPictures(first, event.pictures);
    expect(all.screens).toHaveLength(30);
    expect(new Set(all.screens.map((s) => s.url)).size).toBe(30);
    expect(communityProblems(all)).toEqual({});
  });
});

describe("the live badge", () => {
  it("shows the first photo, else the note, in the chosen language", () => {
    const noted = form({
      badgeName: "Example",
      badgeNote: "no photos",
      french: { ...emptyCommunityEvent().french, badgeName: "Exemple" },
    });
    expect(formBadge(noted, "en")).toMatchObject({
      name: "Example",
      date: "Mar 2026",
      note: "no photos",
      picture: null,
    });
    expect(formBadge(noted, "fr").name).toBe("Exemple");
    const pictured = withPictures(noted, [
      { ...size("one"), alt: "", altFr: "", line: "", lineFr: "" },
    ]);
    expect(formBadge(pictured, "en")).toMatchObject({
      note: null,
      picture: { url: url("one") },
    });
  });

  it("stands a date that is half typed", () => {
    expect(formBadge(form({ startDate: "2026" }), "en").date).toBe("");
  });
});

describe("the settings form", () => {
  const stored = {
    intro: "Hello",
    wallTitle: null,
    wallText: null,
    certificatesTitle: null,
    certificatesText: "Hung up",
    inviteTitle: null,
    inviteText: null,
    seoDescription: null,
    heroImage: { ...size("hero"), alt: "A crowd", focusX: 0.4, focusY: 0.3 },
    heroPoints: [{ x: 0.1, y: 0.2 }],
    marqueeWords: ["Example City"],
    translations: { fr: { intro: "Bonjour", marqueeWords: ["Ville"] } },
  };

  it("gives back what it was given", () => {
    const body = settingsBody(settingsFormFromRow(stored));
    expect(body).toEqual(stored);
    expect(communitySettingsSchema.parse(body)).toMatchObject(stored);
  });

  it("accepts nothing at all, and has no points without a photo", () => {
    expect(settingsProblems(settingsFormFromRow({}))).toEqual({});
    expect(
      settingsBody({ ...settingsFormFromRow(stored), hero: null }).heroPoints,
    ).toEqual([]);
  });

  it("says where a problem is", () => {
    const bad = settingsFormFromRow(stored);
    bad.heroAlt = "";
    bad.french.wallTitle = "x".repeat(400);
    expect(Object.keys(settingsProblems(bad)).sort()).toEqual([
      "fr:wallTitle",
      "heroImage.alt",
    ]);
  });
});
