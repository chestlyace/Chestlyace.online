import { describe, expect, it } from "vitest";
import { readTranslateRequest, workOf } from "@/lib/translate/request";
import {
  eventLines,
  fillEvent,
  fillSettings,
  settingsLines,
} from "./communityDraft";
import {
  communityBody,
  communityFormFromRow,
  settingsBody,
  settingsFormFromRow,
} from "./communityForm";
import { keysToFill, landing, pressOf } from "./frenchDraft";

const picture = (name: string, more = {}) => ({
  url: `https://example.com/${name}.jpg`,
  width: 300,
  height: 200,
  alt: `Alt ${name}`,
  ...more,
});
const event = () =>
  communityFormFromRow({
    id: 4,
    title: "Example Meetup",
    badgeName: "Example",
    role: "Attendee",
    part: "speaker",
    dateLabel: "2019 or 2020",
    videoUrl: "https://youtu.be/abcdefghijk",
    videoLine: "Watch",
    story: "It rained.",
    screens: [
      picture("a", { heading: "Morning", headingFr: "Le matin" }),
      picture("b", { quote: "Ship it", quoteSource: "A speaker" }),
    ],
    people: [
      { id: "1", name: "Example Person", who: "A friend", agreed: true },
      { id: "2", name: "Another", how: "At lunch", photo: picture("c") },
    ],
    certificate: {
      ...picture("d"),
      title: "Certificate",
      as: "volunteer",
      issuer: "An organiser",
      date: "October 2026",
      shown: false,
    },
    translations: { fr: { role: "Dans la salle" } },
  } as never);

const answerTo = (body: unknown) => {
  const request = readTranslateRequest(body);
  if (!request) throw new Error("The route would refuse this");
  return workOf(request);
};

describe("an event's French", () => {
  it("asks for what lacks French: the event, its photos and its people", () => {
    const lines = eventLines(event());
    const { body } = pressOf("community-events", 4, lines, keysToFill(lines));
    expect(body).toEqual({
      resource: "community-events",
      id: 4,
      fields: {
        title: "Example Meetup",
        badgeName: "Example",
        dateLabel: "2019 or 2020",
        videoLine: "Watch",
        story: "It rained.",
      },
      context: { role: "Dans la salle" },
      ribbon: [{ part: "Speaker" }],
      screens: [
        { alt: "Alt a" },
        { alt: "Alt b", quote: "Ship it", quoteSource: "A speaker" },
      ],
      certificate: [{ as: "volunteer", date: "October 2026" }],
      people: [{ who: "A friend" }, { how: "At lunch", alt: "Alt c" }],
    });
    const { entries, asked } = answerTo(body);
    expect(asked).toEqual([
      "title",
      "badgeName",
      "dateLabel",
      "videoLine",
      "story",
      "screens",
      "ribbon",
      "certificate",
      "people",
    ]);
    // No name and no answer about agreeing goes to the model.
    const sent = JSON.stringify(entries);
    expect(sent).not.toMatch(/Example Person|Another|agreed/);
    expect(entries.find(({ key }) => key === "badgeName")?.label).toContain(
      "at most 28 characters",
    );
  });

  it("leaves out a part that is off", () => {
    const form = event();
    form.have = {
      photos: false,
      video: false,
      story: false,
      people: false,
      certificate: false,
    };
    form.undated = false;
    form.part = null;
    expect(eventLines(form).map(({ key }) => key)).toEqual([
      "title",
      "badgeName",
      "badgeNote",
      "place",
      "role",
    ]);
  });

  it("puts each answer where it belongs, and changes nothing else", () => {
    const form = event();
    const lines = eventLines(form);
    const { read } = pressOf("community-events", 4, lines, keysToFill(lines));
    const filled = read({
      fr: { title: "Rencontre" },
      ribbon: [{ part: "Intervenant" }],
      certificate: [{ as: "bénévole", date: "octobre 2026" }],
      screens: [{ alt: "A fr" }, { alt: "B fr", quote: "Livrez" }],
      people: [{ who: "Une amie" }, { how: "Au déjeuner", alt: "C fr" }],
    });
    // Meanwhile the photos changed places and one person was removed.
    form.screens.reverse();
    form.people.shift();
    const next = fillEvent(form, landing(filled, lines, eventLines(form)));
    expect(next.screens.map((s) => [s.altFr, s.quoteFr])).toEqual([
      ["B fr", "Livrez"],
      ["A fr", ""],
    ]);
    expect(next.partFr).toBe("Intervenant");
    expect(next.certificate).toEqual({
      ...form.certificate,
      asFr: "bénévole",
      dateFr: "octobre 2026",
    });
    expect(next.screens[1].headingFr).toBe("Le matin");
    expect(next.people).toHaveLength(1);
    expect(next.people[0]).toMatchObject({
      howFr: "Au déjeuner",
      photoAltFr: "C fr",
      agreed: false,
    });
    expect(next.french).toMatchObject({
      title: "Rencontre",
      role: "Dans la salle",
    });
    const english = (body: object) =>
      JSON.stringify(body, (key, value) =>
        key.endsWith("Fr") || key === "translations" ? undefined : value,
      );
    expect(english(communityBody(next))).toBe(english(communityBody(form)));
  });
});

describe("the settings' French", () => {
  const form = () =>
    settingsFormFromRow({
      intro: "Hello",
      marqueeWords: ["Example City"],
      heroImage: picture("hero"),
      translations: {},
    });

  it("asks for the wording, the city names and the photo, and fills them", () => {
    const lines = settingsLines(form());
    const { body, read } = pressOf(
      "community-settings",
      undefined,
      lines,
      keysToFill(lines),
    );
    expect(body).toEqual({
      resource: "community-settings",
      fields: { intro: "Hello", marqueeWords: ["Example City"] },
      images: [{ alt: "Alt hero" }],
    });
    answerTo(body);
    const filled = read({
      fr: { intro: "Bonjour", marqueeWords: ["Ville"] },
      images: [{ alt: "La salle" }],
    });
    expect(settingsBody(fillSettings(form(), filled))).toMatchObject({
      heroImage: { altFr: "La salle" },
      translations: { fr: { intro: "Bonjour", marqueeWords: ["Ville"] } },
    });
    // Another opening photo meanwhile: the old one's description is not used.
    const other = form();
    other.hero = { ...other.hero!, url: "https://example.com/other.jpg" };
    const landed = landing(filled, lines, settingsLines(other));
    expect(fillSettings(other, landed).heroAltFr).toBe("");
  });
});
