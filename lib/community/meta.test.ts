import { describe, expect, it } from "vitest";
import { eventDescription, eventJsonLd, homeJsonLd, shareImage } from "./meta";
import type { PublicCommunityEvent, PublicScreen } from "./public";

const screen = (more: Partial<PublicScreen> = {}): PublicScreen => ({
  url: "https://res.cloudinary.com/x/image/upload/v1/a.jpg",
  width: 3000,
  height: 2000,
  alt: "",
  focusX: 0.5,
  focusY: 0,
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
  ...more,
});
const event = (
  more: Partial<PublicCommunityEvent> = {},
): PublicCommunityEvent => ({
  slug: "example-meetup",
  title: "Example Meetup",
  badgeName: "Example",
  badgeNote: null,
  badgeStyle: 1,
  badgeImage: null,
  startDate: "2027-03-03",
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
  ...more,
});
const video = {
  provider: "youtube",
  id: "abcdefghijk",
  line: "The talk",
  poster: null,
} as unknown as NonNullable<PublicCommunityEvent["video"]>;

describe("an event's description", () => {
  it("is the first thing said about the event", () => {
    const story = "It *rained* all day. Nobody left.";
    const all = { screens: [screen({ line: "Doors" })], video, story };
    expect(eventDescription(event(all), "en")).toBe("Doors");
    expect(eventDescription(event({ ...all, screens: [screen()] }), "en")).toBe(
      "The talk",
    );
    expect(eventDescription(event({ story }), "en")).toBe("It rained all day.");
    expect(eventDescription(event(), "en")).toBe(
      "Attendee · 3 March 2027 · Example City",
    );
    const ribbon = { kind: "volunteer" as const, text: "Volunteer" };
    expect(
      eventDescription(event({ ribbon, role: "Tech Photographer" }), "en"),
    ).toBe("Volunteer, Tech Photographer · 3 March 2027 · Example City");
  });
});

describe("the share picture", () => {
  it("is the first screen's, 1200 by 630 around its focus point", () => {
    expect(shareImage(event({ screens: [screen()] }))).toMatch(
      /upload\/c_crop,g_north_west,h_1575,w_3000,x_0,y_0\/.*w_1200/,
    );
    expect(shareImage(event())).toBeNull();
  });
});

describe("a certificate", () => {
  it("is never the share picture, nor in a description or structured data", () => {
    const only = event({
      certificate: {
        url: "https://res.cloudinary.com/x/image/upload/v1/paper.jpg",
        width: 1800,
        height: 1260,
        title: "Certificate of Participation",
        as: "volunteer",
        issuer: "Example Meetup",
        date: "October 2026",
        word: { x: 0.5, y: 0.6, width: 0.12, height: 0.04 },
      },
    });
    expect(shareImage(only)).toBeNull();
    expect(eventDescription(only, "en")).toBe(eventDescription(event(), "en"));
    expect(eventJsonLd(only, "en")).toEqual(eventJsonLd(event(), "en"));
    expect(homeJsonLd([only], { seoDescription: "" }, "en")).toEqual(
      homeJsonLd([event()], { seoDescription: "" }, "en"),
    );
  });
});

describe("structured data", () => {
  it("says a date and a place only when they are known", () => {
    expect(eventJsonLd(event({ endDate: "2027-03-05" }), "en").about).toEqual({
      "@type": "Event",
      name: "Example Meetup",
      startDate: "2027-03-03",
      endDate: "2027-03-05",
      location: { "@type": "Place", name: "Example City" },
    });
    const vague = event({
      startDate: null,
      dateLabel: "2019 or 2020",
      place: null,
    });
    expect(eventJsonLd(vague, "en").about).toEqual({
      "@type": "Event",
      name: "Example Meetup",
    });
  });

  it("never names a person, not even one who agreed", () => {
    const met = event({
      people: [
        { name: "PLANTED", who: "PLANTED", how: null, photo: null, link: null },
      ],
    });
    const all = [
      eventJsonLd(met, "en"),
      homeJsonLd([met], { seoDescription: "S" }, "fr"),
      eventDescription(met, "en"),
    ];
    expect(JSON.stringify(all)).not.toContain("PLANTED");
    expect(JSON.stringify(all)).toContain("/fr/events/example-meetup");
  });
});
