import { describe, expect, it } from "vitest";
import { getMessages } from "@/content/messages";
import { openRadius, shutterHole } from "./blades";
import { displaySize } from "@/components/community/event/parts";
import { certificateView, pencil } from "./certificate";
import { byView, focusInBox, focusPosition, framePixels } from "./focus";
import { isSlow, screenImage } from "./frames";
import type { PublicCommunityEvent, PublicScreen } from "./public";
import { eventPage, initials, nextEvent } from "./screens";

const picture = (over: Partial<PublicScreen> = {}): PublicScreen => ({
  url: "https://res.cloudinary.com/x/image/upload/v1/a.jpg",
  width: 2400,
  height: 1600,
  alt: "People around a table",
  focusX: 0.9,
  focusY: 0.5,
  focusSize: null,
  viewX: null,
  viewY: null,
  tag: null,
  heading: null,
  line: null,
  quote: null,
  quoteSource: null,
  wall: null,
  wallFaces: [],
  ...over,
});

const event: PublicCommunityEvent = {
  slug: "example-meetup",
  title: "Example Meetup",
  badgeName: "Example",
  badgeNote: null,
  badgeStyle: 1,
  badgeImage: null,
  startDate: "2026-03-07",
  endDate: null,
  dateLabel: null,
  place: "Example City",
  role: "Attendee",
  ribbon: null,
  screens: [],
  video: null,
  story: null,
  people: [],
  certificate: null,
  album: null,
};
const certificate = {
  url: "https://res.cloudinary.com/x/image/upload/v1/paper.jpg",
  width: 1800,
  height: 1260,
  title: "Certificate of Participation",
  as: "volunteer",
  issuer: "Example Meetup",
  date: "October 2026",
  word: { x: 0.5, y: 0.6, width: 0.12, height: 0.04 },
};
const video = {
  provider: "youtube" as const,
  id: "aaaaaaaaaaa",
  line: null,
  poster: null,
};
const page = (over: Partial<PublicCommunityEvent>, lang: "en" | "fr" = "en") =>
  eventPage({ ...event, ...over }, lang, getMessages(lang).community, null);
const kinds = (over: Partial<PublicCommunityEvent>) =>
  page(over).screens.map((screen) => screen.kind);

describe("how the owner took part, on the first screen", () => {
  const ribbon = { kind: "volunteer" as const, text: "Volunteer" };
  const opening = (over: Partial<PublicCommunityEvent>) =>
    page(over).screens[0].opening;

  it("is said whichever screen comes first", () => {
    for (const over of [
      { screens: [picture()] },
      { screens: [picture({ quote: "Words" })] },
      { video },
      { story: "One." },
    ])
      expect(opening({ ...over, ribbon, role: "Photographer" })).toEqual({
        title: "Example Meetup",
        took: { ribbon, role: "Photographer" },
        facts: "7 March 2026 · Example City",
      });
    expect(opening({ ribbon, role: "volunteer" })?.took?.role).toBe("");
  });

  it("is as before without a ribbon", () => {
    expect(opening({ screens: [picture()] })).toEqual({
      title: "Example Meetup",
      took: null,
      facts: "7 March 2026 · Example City",
    });
    expect(opening({ story: "One." })?.facts).toBe(
      "7 March 2026 · Example City · Attendee",
    );
  });
});

describe("an event's screens (design.md §14.30)", () => {
  it("come in order, and an empty part is not there", () => {
    const people = [
      { name: "Example Person", who: null, how: null, photo: null, link: null },
    ];
    expect(
      kinds({
        screens: [picture(), picture({ quote: "Words" })],
        video,
        story: "One.\n\nTwo.",
        people,
      }),
    ).toEqual(["photo", "quote", "video", "story", "story", "person"]);
    expect(kinds({ video, story: "One." })).toEqual(["video", "story"]);
    expect(kinds({ story: "One.", people })).toEqual([
      "title",
      "story",
      "person",
    ]);
    expect(kinds({ people })).toEqual(["title", "person"]);
  });

  it("only the first carries the event", () => {
    const facts = "7 March 2026 · Example City";
    const title = "Example Meetup";
    const openings = (over: Partial<PublicCommunityEvent>) =>
      page(over).screens.map((screen) => screen.opening);
    expect(openings({ screens: [picture(), picture()], video })).toEqual([
      { title, took: null, facts },
      null,
      null,
    ]);
    expect(openings({ video, story: "One." })).toEqual([
      { title, took: null, facts },
      null,
    ]);
    // With words only, what they did there is said too.
    expect(openings({ story: "One." })).toEqual([
      { title, took: null, facts: `${facts} · Attendee` },
      null,
    ]);
    expect(
      openings({
        story: "One.",
        startDate: null,
        dateLabel: "2019 or 2020",
        place: null,
      })[0]?.facts,
    ).toBe("2019 or 2020 · Attendee");
  });

  it("names every screen, in the page's language", () => {
    const labels = (lang: "en" | "fr") =>
      page(
        { screens: [picture(), picture()], story: "One.\n\nTwo." },
        lang,
      ).screens.map((screen) => screen.label);
    expect(labels("en")).toEqual([
      "Photo 1 of 2",
      "Photo 2 of 2",
      "The story, 1 of 2",
      "The story, 2 of 2",
    ]);
    expect(labels("fr")[2]).toBe("Le récit, 1 sur 2");
  });

  it("has one frame for each picture, cut around its focus point", () => {
    const { frames } = page({
      screens: [picture({ height: 2400 }), picture({ heading: "The room" })],
    });
    expect(frames.map(({ label }) => label)).toEqual([
      "Photo 1: People around a table",
      "Photo 2: The room",
    ]);
    expect(frames[0].src).toContain(
      "c_crop,g_north_west,h_1600,w_2400,x_0,y_400/",
    );
    expect(page({ screens: [picture({ alt: "" })] }).frames[0].label).toBe(
      "Photo 1",
    );
  });

  it("marks a person as hidden only when the owner's preview says so", () => {
    const person = { name: "A", who: null, how: null, photo: null, link: null };
    const hidden = (people: (typeof person & { agreed?: boolean })[]) =>
      eventPage(
        { ...event, people },
        "en",
        getMessages("en").community,
        null,
      ).screens.flatMap((screen) =>
        screen.kind === "person" ? [screen.hidden] : [],
      );
    expect(hidden([person])).toEqual([false]);
    expect(
      hidden([
        { ...person, agreed: true },
        { ...person, agreed: false },
      ]),
    ).toEqual([false, true]);
  });

  it("goes round the rack, and nowhere from a lone badge", () => {
    const events = ["a", "b", "c"].map((slug) => ({ slug, title: slug }));
    expect(nextEvent(events, "a")?.slug).toBe("b");
    expect(nextEvent(events, "c")?.slug).toBe("a");
    expect(nextEvent(events.slice(0, 1), "a")).toBeNull();
  });

  it("takes initials from the first two names", () => {
    expect(initials("Example Person Third")).toBe("EP");
    expect(initials("  élise ")).toBe("é");
  });
});

describe("an event's certificate (design.md §13.88)", () => {
  const person = {
    name: "Example Person",
    who: null,
    how: null,
    photo: null,
    link: null,
  };

  it("is the last screen, and no photo", () => {
    const all = {
      screens: [picture()],
      video,
      story: "One.",
      people: [person],
    };
    const before = page(all);
    const after = page({ ...all, certificate });
    expect(after.screens.slice(0, -1)).toEqual(before.screens);
    expect(after.screens.at(-1)).toMatchObject({
      kind: "certificate",
      label: "Certificate",
      opening: null,
    });
    expect(after.frames).toEqual(before.frames);
  });

  it("alone, comes after the event's name", () => {
    const { screens } = page({ certificate });
    expect(screens).toHaveLength(2);
    expect(screens[0].opening?.title).toBe("Example Meetup");
    expect(screens[1].kind).toBe("certificate");
  });

  it("says what is printed, and nothing about what is not known", () => {
    const words = getMessages("en").community;
    const view = (over: object) =>
      certificateView(
        { ...event, certificate: { ...certificate, ...over } },
        "en",
        words,
      )!;
    expect(view({})).toMatchObject({
      href: "/events/example-meetup#certificate",
      alt: "Certificate of Participation, volunteer, from Example Meetup",
      facts: "As volunteer. Example Meetup, October 2026.",
      go: "seeEvent",
    });
    const plain = { as: null, issuer: null, date: null, word: null };
    expect(view(plain)).toMatchObject({
      alt: "Certificate of Participation",
      facts: "",
    });
    // The ribbon never fills in for the certificate.
    const ribbon = { kind: "speaker" as const, text: "Speaker" };
    expect(
      certificateView(
        {
          ...event,
          ribbon,
          certificate: { ...certificate, as: null },
        } as never,
        "en",
        words,
      )!.facts,
    ).toBe("Example Meetup, October 2026.");
  });

  it("has a pencil line around its word, in the paper's proportions", () => {
    const { left, top, width, height, viewBox } = pencil(
      certificate.word,
      certificate,
    );
    expect(left + width / 2).toBeCloseTo(0.5);
    expect(top + height / 2).toBeCloseTo(0.6);
    const [, , across, down] = viewBox.split(" ").map(Number);
    expect(across / down).toBeCloseTo((width * 1800) / (height * 1260), 2);
  });
});

describe("a picture on a screen (design.md §13.82)", () => {
  it("finds the focus point inside the box, at the edges too", () => {
    for (const focusX of [0, 0.2, 0.5, 0.9, 1])
      for (const focusY of [0, 0.4, 1])
        for (const box of [0.4, 1, 1.5, 3]) {
          const at = focusInBox(picture({ focusX, focusY }), box);
          expect(at.x).toBeGreaterThanOrEqual(-0.01);
          expect(at.x).toBeLessThanOrEqual(1.01);
          expect(at.y).toBeGreaterThanOrEqual(-0.01);
          expect(at.y).toBeLessThanOrEqual(1.01);
        }
    // In the middle of a tall box, away from the edges.
    expect(focusInBox(picture({ focusX: 0.5 }), 0.5).x).toBeCloseTo(0.5);
    expect(focusPosition(picture({ focusX: 0.5 }), 0.5)).toBe("50% 50%");
  });

  it("sizes the brackets for the picture, 56px to what is seen", () => {
    const phone = { width: 390, height: 600 };
    expect(framePixels(0.4, 600, phone)).toBe(240);
    expect(framePixels(null, 600, phone)).toBe(156);
    expect(framePixels(undefined, 600, phone)).toBe(156);
    expect(framePixels(0.1, 300, phone)).toBe(56);
    expect(framePixels(0.6, 900, phone)).toBe(367);
    expect(framePixels(0.4, 2160, { width: 1440, height: 700 })).toBe(630);
  });

  it("gives photo and quote screens their picture's size", () => {
    const { screens } = page({
      screens: [
        picture({ focusSize: 0.4 }),
        picture({ focusSize: 0.2, quote: "Hello" }),
      ],
    });
    expect(screens).toMatchObject([
      { kind: "photo", picture: { focusSize: 0.4 } },
      { kind: "quote", picture: { focusSize: 0.2 } },
    ]);
  });

  it("sets a heading smaller from 33 letters, or for a long word", () => {
    const size = { across: 10, high: 20, most: 100 };
    const pixels = (text: string) =>
      Number(/(\d+)px\)\)$/.exec(displaySize(text, size))?.[1]);
    expect(pixels("word ".repeat(6) + "ab")).toBe(100);
    expect(pixels("word ".repeat(6) + "abc")).toBe(75);
    expect(pixels("a".repeat(30))).toBeLessThan(75);
  });

  it("asks for nothing over 1100 on a slow connection", () => {
    const widths = (small: boolean) =>
      screenImage(picture(), { small, share: 0.83 })
        .srcSet?.split(", ")
        .map((part) => part.split(" ")[1]);
    expect(widths(false)).toEqual(["480w", "1100w", "2000w"]);
    expect(widths(true)).toEqual(["480w", "1100w"]);
    expect(isSlow({ saveData: true })).toBe(true);
    expect(isSlow({ effectiveType: "slow-2g" })).toBe(true);
    expect(isSlow({ effectiveType: "3g" })).toBe(true);
    expect(isSlow({ effectiveType: "4g" })).toBe(false);
    expect(isSlow(undefined)).toBe(false);
  });

  it("knows a wide picture is wider than the screen", () => {
    expect(screenImage(picture(), { small: false, share: 0.83 }).sizes).toBe(
      "max(100vw, 125vh)",
    );
  });
});

describe("a picture placed by another spot than its brackets' (design.md §13.82)", () => {
  const tall = { width: 1000, height: 1000, focusX: 0.5, focusY: 0.8 };

  it("shows the view, and keeps the brackets on the focus point", () => {
    const seen = { ...picture(tall), viewX: 0.5, viewY: 0.5 };
    // Half of the height shows, from 25% to 75%.
    expect(focusPosition(byView(seen), 2)).toBe("50% 50%");
    expect(focusInBox({ ...seen, focusY: 0.7 }, 2)).toEqual({
      x: 0.5,
      y: expect.closeTo(0.9),
    });
  });

  it("is its focus point when there is no view, each way", () => {
    expect(byView(picture(tall))).toMatchObject({ focusX: 0.5, focusY: 0.8 });
    expect(byView({ ...picture(tall), viewX: 0 })).toMatchObject({
      focusX: 0,
      focusY: 0.8,
    });
  });

  it("goes to the page", () => {
    const { screens } = page({
      screens: [picture({ viewX: 0.2, viewY: 0.3 })],
    });
    expect(screens[0]).toMatchObject({ picture: { viewX: 0.2, viewY: 0.3 } });
  });
});

describe("the shutter (design.md §13.81)", () => {
  it("keeps the same corners from closed to open, so it can be animated", () => {
    const corners = (path: string) => path.split(",").length;
    const open = shutterHole(390, 844, openRadius(390, 844), 0);
    expect(corners(shutterHole(390, 844, 0, 1.1))).toBe(corners(open));
    expect(shutterHole(100, 100, 0, 0)).toContain("50.0px 50.0px");
  });

  it("opens past the corners of any screen", () => {
    for (const [width, height] of [
      [360, 740],
      [1440, 900],
      [2560, 700],
    ])
      // A seven-sided hole reaches cos(π/7) of its radius at its flattest.
      expect(openRadius(width, height) * Math.cos(Math.PI / 7)).toBeGreaterThan(
        Math.hypot(width, height) / 2,
      );
  });
});
