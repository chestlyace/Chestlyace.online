import { describe, expect, it } from "vitest";
import { TRANSLATABLE } from "@/lib/i18n/translatable";
import { readTranslateRequest } from "@/lib/translate/request";
import { adminConfig, apiName, translatableNames } from "./config";
import type { EventForm } from "./creativesForm";
import { emptyEvent, eventBody } from "./creativesForm";
import {
  canRedo,
  creditKey,
  creditLines,
  fieldLines,
  fillCreative,
  keysToFill,
  landing,
  nothingToFill,
  pictureKey,
  pictureLines,
  pressOf,
  type Line,
} from "./frenchDraft";

const EDITORS = [
  "profile",
  "services",
  "projects",
  "experience",
  "volunteering",
  "certifications",
  "faq",
  "creative-services",
  "creative-faqs",
  "creatives-settings",
  "newsletter",
  "design",
  "photography",
].map((id) => adminConfig(id)!);

const field = (
  name: string,
  english: Line["english"],
  french: Line["french"],
) => ({ key: name, english, french, at: { field: name } }) satisfies Line;

const picture = (name: string, alt: string, more = {}) => ({
  url: `https://res.cloudinary.com/x/image/upload/v1/${name}.jpg`,
  width: 1200,
  height: 800,
  alt,
  ...more,
});

const event = (over: Partial<EventForm> = {}): EventForm => ({
  ...emptyEvent(),
  images: [
    picture("a", "A singer", { caption: "The finale" }),
    picture("b", "A drummer", { altFr: "Une batteuse" }),
    picture("c", "The crowd"),
  ],
  credits: [
    { role: "Lighting", name: "Example Person", url: "" },
    { role: "Sound", name: "Another Example", url: "", roleFr: "Son" },
  ],
  ...over,
});
const linesOf = (form: EventForm) => [
  ...pictureLines(form.images, true),
  ...creditLines(form.credits),
];
const a = event().images[0].url;
const c = event().images[2].url;

describe("the Translate button in every editor (docs/i18n.md §14)", () => {
  it("fills only fields with English and no French", () => {
    const lines = [
      field("title", "Hello", ""),
      field("description", "Words", "Des mots"),
      field("location", "  ", ""),
      field("items", ["One"], []),
      field("covered", [], []),
    ];
    expect(keysToFill(lines)).toEqual(["title", "items"]);
    expect(nothingToFill(lines)).toBeNull();
    expect(nothingToFill([lines[1]])).toBe("filled");
    expect(nothingToFill([lines[2], lines[4]])).toBe("no-english");
    expect(lines.map(canRedo)).toEqual([false, true, false, false, false]);
  });

  it("never offers the résumé, a file", () => {
    const names = Object.keys(TRANSLATABLE.profile);
    expect(names).toContain("resumeUrl");
    const lines = fieldLines(
      "profile",
      names,
      () => "English",
      () => "",
    );
    expect(lines.map((line) => line.key)).toEqual(
      names.filter((name) => name !== "resumeUrl"),
    );
  });

  it("sends each editor's fields in a shape the route accepts", () => {
    for (const config of EDITORS) {
      const resource = apiName(config);
      const kinds = TRANSLATABLE[
        resource as keyof typeof TRANSLATABLE
      ] as Record<string, string>;
      const lines = fieldLines(
        resource,
        translatableNames(config),
        (name) => (kinds[name] === "list" ? ["One", "Two"] : "English"),
        (name) => (kinds[name] === "list" ? [] : ""),
      );
      const { body } = pressOf(resource, 3, lines, keysToFill(lines));
      expect(readTranslateRequest(body), config.id).not.toBeNull();
      expect(Object.keys(body.fields).length, config.id).toBeGreaterThan(0);
    }
  });

  it("sends the French already written as context, unless it is too long to be read", () => {
    const lines = [
      field("title", "Hello", ""),
      field("description", "Words", "Des mots"),
      field("items", ["One"], ["x".repeat(81)]),
    ];
    const { body } = pressOf("services", undefined, lines, ["title"]);
    expect(body).toEqual({
      resource: "services",
      fields: { title: "Hello" },
      context: { description: "Des mots" },
    });
    expect(readTranslateRequest(body)).not.toBeNull();
  });

  it("asks for the pictures and credits that lack French, and finds their answers", () => {
    const lines = linesOf(event());
    const { body, read } = pressOf("photo-events", 7, lines, keysToFill(lines));
    expect(body).toEqual({
      resource: "photo-events",
      id: 7,
      fields: {},
      images: [
        { alt: "A singer", caption: "The finale" },
        { alt: "The crowd" },
      ],
      credits: [{ role: "Lighting" }],
    });
    expect(readTranslateRequest(body)).not.toBeNull();
    expect(
      read({
        fr: {},
        images: [
          { alt: "Une chanteuse", caption: "Le final" },
          { alt: "La foule" },
        ],
        credits: [{ role: "Lumières" }],
      }),
    ).toEqual({
      [pictureKey(a, "alt")]: "Une chanteuse",
      [pictureKey(a, "caption")]: "Le final",
      [pictureKey(c, "alt")]: "La foule",
      [creditKey(0)]: "Lumières",
    });
  });

  it("translates one picture's caption again without the rest", () => {
    const form = event();
    form.images[0].captionFr = "Fin";
    const { body } = pressOf("photo-events", 7, linesOf(form), [
      pictureKey(a, "caption"),
    ]);
    expect(body.images).toEqual([{ caption: "The finale" }]);
    expect(body.credits).toBeUndefined();
  });

  it("keeps each word of a list once and leaves out what was not asked for", () => {
    const lines = [field("items", ["One", "Two", "Three"], [])];
    const { read } = pressOf("services", 1, lines, ["items"]);
    expect(read({ fr: { items: ["Un", "un ", ""], title: "Non" } })).toEqual({
      items: ["Un"],
    });
    expect(read({ fr: { items: ["", " "] } })).toEqual({});
  });
});

describe("an answer that comes after other edits", () => {
  const filled = {
    [pictureKey(a, "alt")]: "Une chanteuse",
    [pictureKey(c, "alt")]: "La foule",
    [creditKey(0)]: "Lumières",
  };

  it("follows a picture that moved and drops one that was removed", () => {
    const sent = linesOf(event());
    const now = event();
    now.images = [now.images[2], now.images[1]];
    const kept = landing(filled, sent, linesOf(now));
    expect(Object.keys(kept)).toEqual([pictureKey(c, "alt"), creditKey(0)]);
    const next = fillCreative(now, kept);
    expect(next.images.map(({ altFr }) => altFr)).toEqual([
      "La foule",
      "Une batteuse",
    ]);
  });

  it("never gives a credit's role to another credit", () => {
    const now = event();
    now.credits = [now.credits[1], now.credits[0]];
    const kept = landing(filled, linesOf(event()), linesOf(now));
    expect(Object.keys(kept)).not.toContain(creditKey(0));
  });

  it("goes into the form and what is saved, and Undo empties it", () => {
    const form = event();
    const next = fillCreative(form, {
      ...filled,
      title: "Rencontre",
      covered: ["Portraits"],
    });
    const body = eventBody(next);
    expect(body.translations).toEqual({
      fr: { title: "Rencontre", covered: ["Portraits"] },
    });
    expect((body.credits as { roleFr?: string }[])[0].roleFr).toBe("Lumières");
    expect((body.images as { altFr?: string }[])[0].altFr).toBe(
      "Une chanteuse",
    );
    const undone = fillCreative(next, {
      [pictureKey(a, "alt")]: "",
      [pictureKey(c, "alt")]: "",
      [creditKey(0)]: "",
      title: "",
      covered: [],
    });
    expect(eventBody(undone)).toEqual(eventBody(form));
  });
});
