import { describe, expect, it } from "vitest";
import { BADGE_SETS, badgeColours, badgeOf, ribbonColours } from "./badge";
import { COMMUNITY_PARTS, ribbonOf, roleBeside, tookPart } from "./ribbon";
import { focusPosition, movedByKey, pointText } from "./focus";
import { holds } from "./holds";

const image = (url: string) => ({
  url,
  width: 1200,
  height: 800,
  focusX: 0.5,
  focusY: 0.5,
});
const event = {
  badgeName: "Example",
  badgeNote: "no photos yet",
  badgeStyle: 1,
  badgeImage: null,
  startDate: null,
  endDate: null,
  dateLabel: "2019 or 2020",
  screens: [],
  ribbon: null,
};

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe("the badge", () => {
  it("shows its own picture, then the first photo, then the pattern", () => {
    const screens = [image("one"), image("two")];
    expect(
      badgeOf({ ...event, screens, badgeImage: image("own") }).picture?.url,
    ).toBe("own");
    expect(badgeOf({ ...event, screens })).toMatchObject({
      picture: { url: "one" },
      note: null,
    });
    expect(badgeOf(event)).toMatchObject({
      picture: null,
      note: "no photos yet",
      date: "2019 or 2020",
    });
  });

  it("has nine colour sets whose words can be read", () => {
    expect(BADGE_SETS).toHaveLength(9);
    for (const [, , , card, text] of BADGE_SETS) {
      const [light, dark] = [luminance(card), luminance(text)].sort(
        (a, b) => b - a,
      );
      expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
    expect(badgeColours(99)).toEqual(badgeColours(1));
  });
});

describe("the ribbon", () => {
  it("says it in the page's language, the owner's French first", () => {
    expect(ribbonOf({ part: null, partFr: "Bénévole" }, "fr")).toBeNull();
    expect(ribbonOf({ part: "volunteer", partFr: "x" }, "en")?.text).toBe(
      "Volunteer",
    );
    const fr = (part: "volunteer" | "speaker", partFr: string | null) =>
      ribbonOf({ part, partFr }, "fr")?.text;
    expect(fr("volunteer", null)).toBe("Bénévole");
    expect(fr("volunteer", "Volontaire")).toBe("Volontaire");
    expect(fr("speaker", null)).toBe("Speaker");
    expect(fr("speaker", " ")).toBe("Speaker");
    expect(fr("speaker", "Intervenant")).toBe("Intervenant");
  });

  it("is yellow for a volunteer, black on a yellow card, white for the others", () => {
    BADGE_SETS.forEach(([, , , card], index) => {
      const yellow = [1, 6].includes(index + 1);
      expect(ribbonColours("volunteer", card)).toEqual(
        yellow
          ? { background: "#141414", color: "#ffc928" }
          : { background: "#ffc928", color: "#141414" },
      );
      for (const kind of COMMUNITY_PARTS.slice(1))
        expect(ribbonColours(kind, card).background).toBe("#ffffff");
    });
  });

  it("leaves out a role that is the ribbon's own word", () => {
    const volunteer = ribbonOf({ part: "volunteer" }, "fr");
    expect(tookPart({ ribbon: volunteer, role: "Photographe" })).toBe(
      "Bénévole, Photographe",
    );
    // The role may have no French yet.
    for (const role of ["bénévole", "Volunteer"])
      expect(roleBeside(volunteer, role)).toBe("");
    expect(tookPart({ ribbon: null, role: "Volunteer" })).toBe("Volunteer");
    expect(tookPart({ ribbon: volunteer, role: "" })).toBe("Bénévole");
  });
});

describe("the focus point", () => {
  const wide = { width: 2000, height: 1000 };

  it("is held as near the middle as the edges allow", () => {
    const at = (focusX: number, ratio = 1) =>
      focusPosition({ ...wide, focusX, focusY: 0.5 }, ratio);
    expect(at(0.5)).toBe("50% 50%");
    expect(at(0)).toBe("0% 50%");
    expect(at(0.95)).toBe("100% 50%");
    // Half the width is seen, from 10% to 60%: 0.1 of the 0.5 that is cut.
    expect(at(0.35)).toBe("20% 50%");
    // Nothing is cut in a box of the same shape.
    expect(at(0, 2)).toBe("50% 50%");
  });

  it("moves with the keys and stays inside", () => {
    expect(movedByKey({ x: 0.5, y: 0.5 }, "ArrowLeft", false)).toEqual({
      x: 0.49,
      y: 0.5,
    });
    expect(movedByKey({ x: 0.95, y: 0.5 }, "ArrowRight", true)?.x).toBe(1);
    expect(movedByKey({ x: 0.1, y: 0.9 }, "Home", false)).toEqual({
      x: 0.5,
      y: 0.5,
    });
    expect(movedByKey({ x: 0.1, y: 0.9 }, "Tab", false)).toBeNull();
    expect(pointText({ x: 0.62, y: 0.4 })).toBe("62% across, 40% down");
  });
});

describe("what an event holds", () => {
  const empty = {
    screens: [],
    videoUrl: null,
    story: null,
    people: [],
    certificate: null,
    photoEventId: null,
  };
  it("is said in words", () => {
    expect(holds(empty)).toBe("Nothing added yet");
    expect(
      holds({
        ...empty,
        screens: Array(15).fill({}),
        story: "Once",
        people: [{}],
        photoEventId: 2,
      }),
    ).toBe("15 photos and a story · 1 person · album linked");
    expect(holds({ ...empty, videoUrl: "https://youtu.be/x" })).toBe("A video");
    expect(
      holds({ ...empty, story: "Once", certificate: { shown: true } }),
    ).toBe("A story and a certificate");
    expect(holds({ ...empty, certificate: { shown: false } })).toBe(
      "A hidden certificate",
    );
  });
});
