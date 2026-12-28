import { describe, expect, it } from "vitest";
import {
  communityBody,
  emptyCommunityEvent,
  newPerson,
  newScreen,
  type CommunityForm,
  type CreativesEvent,
} from "@/lib/admin/communityForm";
import type { Draft } from "./answer";
import {
  askAccess,
  askDraft,
  blockedBy,
  checkText,
  draftProblem,
  landedText,
  readDraftOutcome,
} from "./ask";
import {
  againBody,
  againOf,
  canFill,
  choicesOf,
  chosen,
  draftBody,
  eventInWords,
  landingOf,
  markOf,
  placeMark,
  withLanding,
  withScreen,
  withWords,
  withoutLanding,
} from "./event";
import type { FocusOf } from "./faces";
import { readDraftRequest } from "./request";

// What "Draft with AI" offers, sends, fills and puts back (design.md §13.89). The event,
// the people and the words are invented.

const size = (name: string) => ({
  url: `https://res.cloudinary.com/demo/image/upload/v1/portfolio/community/${name}.webp`,
  width: 1500,
  height: 1000,
});
const album = (count: number, words: object = {}): CreativesEvent => ({
  id: 4,
  title: "Example Conf",
  eventDate: "2027-03-03",
  place: "Sampletown",
  role: "",
  isPublished: true,
  french: { title: "", place: "", role: "" },
  pictures: Array.from({ length: count }, (_, i) => ({
    ...size(`album-${i + 1}`),
    alt: "",
    altFr: "",
    line: "",
    lineFr: "",
    ...(i === 0 ? words : {}),
  })),
});
const person = {
  ...newPerson({ name: "Awa", photo: size("awa") }),
  agreed: false,
};
const event = (more: Partial<CommunityForm> = {}): CommunityForm => ({
  ...emptyCommunityEvent(),
  title: "Example Conf",
  slug: "example-conf",
  badgeName: "Example Conf",
  startDate: "2027-03-03",
  endDate: "2027-03-05",
  place: "Sampletown",
  part: "volunteer",
  people: [person],
  ...more,
});
const face = (id: string, faces = 2): FocusOf => ({
  id,
  focusX: faces ? 0.3 : 0.5,
  focusY: faces ? 0.4 : 0.5,
  ...(faces ? { focusSize: 0.32 } : {}),
  note: { faces, sharp: 0, smiling: 0, eyesClosed: 0 },
});
const words = (id: string, more: object = {}) => ({
  id,
  alt: "People at a table",
  heading: "The room fills up",
  line: "Everyone finds a seat",
  tag: "Morning",
  ...more,
});
const draft = (more: Partial<Draft> = {}): Draft => ({
  pictures: [],
  check: [],
  ...more,
});
const sendable = {
  words: "We came early.",
  asStory: true,
  keep: 15,
  found: [] as FocusOf[],
};

describe("the pictures to choose from", () => {
  it("are the event's, the album's and the uploads, each once", () => {
    const mine = newScreen(size("album-2"), { alt: "Mine" });
    const form = event({ screens: [mine] });
    const choices = choicesOf(form, album(3), [size("new"), size("album-1")]);
    expect(
      choices.map(({ id, url, key }) => [id, url.split("/").at(-1), key]),
    ).toEqual([
      ["P01", "album-2.webp", mine.key],
      ["P02", "album-1.webp", undefined],
      ["P03", "album-3.webp", undefined],
      ["P04", "new.webp", undefined],
    ]);
  });

  it("are never the certificate or someone met, even from the album", () => {
    const form = event({
      certificate: {
        ...size("paper"),
        title: "",
        as: "",
        asFr: "",
        issuer: "",
        date: "",
        dateFr: "",
        word: null,
        shown: true,
      },
    });
    expect(choicesOf(form, undefined, [size("awa"), size("paper")])).toEqual(
      [],
    );
  });
});

describe("what is sent", () => {
  it("is a request the server takes, with nothing about the people met", () => {
    const mine = newScreen(size("album-1"), {
      alt: "Mine",
      line: "My line",
      heading: "x".repeat(200),
    });
    const form = event({ screens: [mine], videoUrl: "https://example.com/v" });
    const from = album(3, { line: "At the door" });
    const body = draftBody(form, {
      ...sendable,
      eventId: 7,
      album: from,
      ticked: choicesOf(form, from, []),
      found: [face("P01")],
    });
    expect(readDraftRequest(body)).not.toBeNull();
    expect(body).toMatchObject({
      eventId: 7,
      title: "Example Conf",
      dates: "3 to 5 March 2027",
      place: "Sampletown",
      part: "volunteer",
      asStory: true,
      keep: 15,
    });
    expect(body.pictures[0]).toMatchObject({
      id: "P01",
      inEvent: true,
      alt: "Mine",
      caption: "At the door",
      note: { faces: 2 },
    });
    expect(body.pictures[1]).toMatchObject({ id: "P02", inEvent: false });
    expect(JSON.stringify(body)).not.toMatch(
      /Awa|awa|agreed|focus|example.com/,
    );
  });

  it("never asks for more than the event can take, or for a story it has", () => {
    const form = event({
      story: "Mine",
      screens: Array.from({ length: 28 }, (_, i) => newScreen(size(`${i}`))),
    });
    const ticked = choicesOf(form, album(5), []);
    const body = draftBody(form, { ...sendable, ticked });
    expect([body.keep, body.asStory]).toEqual([2, false]);
    const mine = ticked.filter(({ key }) => key);
    expect(draftBody(form, { ...sendable, ticked: mine }).keep).toBe(0);
  });

  it("copes with a form that is hardly filled in", () => {
    const form = { ...emptyCommunityEvent(), startDate: "2027-0" };
    const ticked = choicesOf(form, album(3), []);
    const body = draftBody(form, { ...sendable, words: " ", ticked });
    expect(readDraftRequest(body)).not.toBeNull();
    expect([body.dates, body.asStory, eventInWords(form)]).toEqual([
      "",
      false,
      "",
    ]);
    expect(eventInWords(event())).toBe(
      "Example Conf, 3 to 5 March 2027, Sampletown, Volunteer",
    );
  });
});

describe("a draft in the form", () => {
  const from = album(5, {
    alt: "From the album",
    altFr: "De l'album",
    line: "Its caption",
  });
  const half = newScreen(size("half"), { heading: "My heading" });
  const placed = newScreen(size("placed"), {
    alt: "Mine",
    focusX: 0.9,
    focusY: 0.5,
    wall: "wide",
    quote: "Hello",
  });
  const form = event({
    screens: [half, placed],
    have: { ...emptyCommunityEvent().have, photos: true },
  });
  // P01 half, P02 placed, P03 to P07 the album.
  const choices = choicesOf(form, from, []);
  const found = ["P01", "P02", "P03", "P04"]
    .map((id) => face(id))
    .concat(face("P05", 0));
  const answer = draft({
    pictures: [
      words("P01", { heading: "Other" }),
      words("P02", { alt: "Other" }),
      words("P05"),
      words("P03", { alt: "Other", line: "Other", wall: true }),
    ],
    badge: "P03",
    story: "We came early.",
    check: [
      { id: "P04", why: "child-close" },
      { id: "P01", why: "fact", field: "heading", text: "Marie" },
      { id: "P05", why: "child" },
    ],
  });
  const landing = landingOf(form, choices, found, answer);
  const next = withLanding(form, landing);

  it("fills what is empty and leaves what is written", () => {
    expect(next.screens).toHaveLength(4);
    expect(next.screens[0]).toEqual({
      ...half,
      alt: "People at a table",
      line: "Everyone finds a seat",
      tag: "Morning",
      focusX: 0.3,
      focusY: 0.4,
      focusSize: 0.32,
    });
    expect(next.screens[1]).toEqual({
      ...placed,
      heading: "The room fills up",
      line: "Everyone finds a seat",
      tag: "Morning",
    });
  });

  it("puts the new pictures last, in its order, with what came with them", () => {
    expect(next.screens[2]).toMatchObject({
      url: size("album-3").url,
      heading: "The room fills up",
      focusX: 0.5,
    });
    expect(next.screens[2].focusSize).toBeUndefined();
    expect(next.screens[3]).toMatchObject({
      url: size("album-1").url,
      alt: "From the album",
      altFr: "De l'album",
      line: "Its caption",
      heading: "The room fills up",
      focusX: 0.3,
    });
  });

  it("only says what would be good for the wall", () => {
    expect(next.screens.map(({ wall }) => wall)).toEqual(["", "wide", "", ""]);
    expect(landing.wall).toEqual([next.screens[3].key]);
  });

  it("touches nothing else of the event", () => {
    const { screens, badgeImage, story, have, ...rest } = next;
    void screens;
    for (const [name, value] of Object.entries(rest))
      expect(value, name).toEqual(form[name as keyof CommunityForm]);
    expect(rest.people).toBe(form.people);
    expect(communityBody(next).people).toEqual(communityBody(form).people);
    expect([badgeImage?.url, badgeImage?.focusX, story]).toEqual([
      size("album-1").url,
      0.3,
      "We came early.",
    ]);
    expect(have).toEqual({ ...form.have, photos: true, story: true });
  });

  it("marks what it wrote, until it is edited", () => {
    const marks = new Set(landing.marks);
    const [first, , , last] = next.screens;
    expect(marks.has(markOf(`${first.key}.alt`, first.alt))).toBe(true);
    expect(marks.has(markOf(`${first.key}.alt`, "Edited"))).toBe(false);
    expect(marks.has(markOf(`${first.key}.heading`, first.heading))).toBe(
      false,
    );
    expect(marks.has(markOf(`${last.key}.alt`, last.alt))).toBe(false);
    expect(marks.has(placeMark(first.key, first))).toBe(true);
    expect(marks.has(placeMark(first.key, { ...first, focusX: 0.6 }))).toBe(
      false,
    );
    expect(marks.has(placeMark(placed.key, placed))).toBe(false);
    expect(marks.has(placeMark("badge", next.badgeImage!))).toBe(true);
    expect(marks.has(markOf("story", next.story))).toBe(true);
  });

  it("is undone whole", () => {
    expect(withoutLanding(next, landing, new Set())).toEqual(form);
    const extra = chosen(choices[3], found);
    expect(extra).toMatchObject({ alt: "", heading: "", focusX: 0.3 });
    expect(
      withoutLanding(withScreen(next, extra), landing, new Set([extra.key])),
    ).toEqual(form);
  });

  it("keeps, when undone, what the owner did elsewhere", () => {
    const own = newScreen(size("own"));
    const later: CommunityForm = {
      ...next,
      place: "Elsewhere",
      badgeImage: { ...size("own-badge"), focusX: 0.5, focusY: 0.5 },
      screens: [own, ...next.screens].map((screen) =>
        screen.key === half.key
          ? { ...screen, heading: "Mine again", alt: "Edited" }
          : screen,
      ),
    };
    const back = withoutLanding(later, landing, new Set());
    expect(back.screens).toEqual([
      own,
      { ...half, heading: "Mine again" },
      placed,
    ]);
    expect([back.place, back.badgeImage?.url]).toEqual([
      "Elsewhere",
      size("own-badge").url,
    ]);
  });

  it("closes again the parts it opened", () => {
    const bare = event();
    const only = landingOf(
      bare,
      choicesOf(bare, from, []),
      [],
      draft({ pictures: [words("P02")], story: "We came early." }),
    );
    const filled = withLanding(bare, only);
    expect([filled.have.photos, filled.have.story]).toEqual([true, true]);
    expect(withoutLanding(filled, only, new Set())).toEqual(bare);
    const own = withScreen(filled, newScreen(size("own")));
    expect(withoutLanding(own, only, new Set()).have.photos).toBe(true);
  });

  it("leaves what was filled or taken out while it worked", () => {
    const meanwhile: CommunityForm = {
      ...form,
      story: "My own",
      badgeImage: { ...size("own"), focusX: 0.5, focusY: 0.5 },
      screens: [{ ...half, alt: "My own", focusX: 0.8 }],
    };
    const late = landingOf(meanwhile, choices, found, answer);
    const after = withLanding(meanwhile, late);
    expect(after.screens[0]).toMatchObject({ alt: "My own", focusX: 0.8 });
    expect(after.screens.some(({ url }) => url === placed.url)).toBe(false);
    expect([after.story, after.badgeImage?.url]).toEqual([
      "My own",
      size("own").url,
    ]);
    // Brought in by hand meanwhile: filled there, not added twice.
    const brought = withScreen(form, newScreen(size("album-3")));
    const twice = withLanding(
      brought,
      landingOf(brought, choices, found, answer),
    );
    expect(
      twice.screens.filter(({ url }) => url === size("album-3").url),
    ).toMatchObject([{ heading: "The room fills up" }]);
  });

  it("never goes over what an event can hold", () => {
    const full = event({
      screens: Array.from({ length: 29 }, (_, i) => newScreen(size(`${i}`))),
    });
    const late = landingOf(
      full,
      choicesOf(full, from, []),
      [],
      draft({ pictures: ["P30", "P31", "P32"].map((id) => words(id)) }),
    );
    expect(late.added).toHaveLength(1);
    const now = withLanding(full, late);
    expect(withScreen(now, newScreen(size("more")))).toBe(now);
  });

  it("says what to check, but not what is written by now", () => {
    expect(landing.check).toEqual([
      { why: "child-close", url: size("album-2").url },
      { why: "child", url: size("album-3").url },
    ]);
    const blank = event({ screens: [{ ...half, heading: "" }] });
    expect(
      landingOf(
        blank,
        choicesOf(blank, from, []),
        [],
        draft({
          check: [{ id: "P01", why: "fact", field: "heading", text: "Marie" }],
        }),
      ).check,
    ).toHaveLength(1);
  });

  it("can fill something only while something is empty", () => {
    const done = newScreen(size("done"), {
      ...words(""),
      focusX: 0.2,
      focusY: 0.2,
    });
    const mine = event({ screens: [done] });
    expect(canFill(mine, choicesOf(mine, undefined, []), false)).toBe(false);
    expect(canFill(mine, choicesOf(mine, undefined, []), true)).toBe(true);
    expect(canFill(mine, choicesOf(mine, from, []), false)).toBe(true);
    const gap = event({ screens: [{ ...done, tag: "" }] });
    expect(canFill(gap, choicesOf(gap, undefined, []), false)).toBe(true);
    expect(canFill(gap, [], false)).toBe(false);
  });
});

describe("Draft again", () => {
  const screen = newScreen(size("one"), {
    alt: "Mine",
    heading: "Mine",
    headingFr: "Le mien",
    wall: "close",
  });
  const form = event({ screens: [newScreen(size("other")), screen] });

  it("sends one picture and no story", () => {
    const body = againBody(form, screen, undefined, 7);
    expect(readDraftRequest(body)).not.toBeNull();
    expect(body).toMatchObject({ only: "P01", asStory: false, keep: 0 });
    expect(body.pictures).toHaveLength(1);
  });

  it("writes over its words alone, and Undo puts them back", () => {
    const { fill, before, marks } = againOf(
      screen,
      screen,
      draft({ pictures: [words("P01", { line: undefined })] }),
    );
    const next = withWords(form, screen.key, fill);
    expect(next.screens[0]).toBe(form.screens[0]);
    expect(next.screens[1]).toEqual({
      ...screen,
      alt: "People at a table",
      heading: "The room fills up",
      tag: "Morning",
    });
    expect(marks).toHaveLength(3);
    expect(withWords(next, screen.key, before)).toEqual(form);
  });

  it("leaves a word changed meanwhile", () => {
    const now = { ...screen, heading: "Changed" };
    const { fill } = againOf(screen, now, draft({ pictures: [words("P01")] }));
    expect(fill).not.toHaveProperty("heading");
    expect(fill.alt).toBe("People at a table");
  });
});

describe("asking", () => {
  const signal = new AbortController().signal;
  const body = againBody(event(), newScreen(size("one")), undefined);
  const answering = (status: number, data: unknown) =>
    (async () => Response.json(data, { status })) as typeof fetch;

  it("reads what the route answers", async () => {
    expect(await askDraft(body, signal, answering(200, draft()))).toEqual({
      ok: true,
      draft: draft(),
    });
    for (const [status, data, problem] of [
      [429, { error: "limit", limit: 20 }, "limit"],
      [422, { error: "declined" }, "declined"],
      [503, { error: "not-configured" }, "not-configured"],
      [502, { error: "failed" }, "failed"],
      [200, { pictures: "none" }, "failed"],
      [500, null, "failed"],
    ] as const)
      expect(readDraftOutcome(status, data)).toMatchObject({
        ok: false,
        problem,
      });
  });

  it("tells a press that was cancelled from one that failed", async () => {
    const down = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    expect(await askDraft(body, signal, down)).toEqual({
      ok: false,
      problem: "failed",
    });
    expect(await askDraft(body, AbortSignal.abort(), down)).toEqual({
      ok: false,
      problem: "cancelled",
    });
    expect(await askAccess(down)).toBeNull();
    expect(await askAccess(answering(401, {}))).toBeNull();
  });
});

describe("the wording", () => {
  const ready = {
    access: { faces: true, drafting: true, limit: 20, left: 5 },
    ticked: 10,
    uploading: false,
    words: 0,
    canFill: true,
  };

  it("says why the button can't be pressed", () => {
    expect(blockedBy(ready)).toBeNull();
    expect(blockedBy({ ...ready, ticked: 67 })).toBe(
      "Untick 7 pictures. 60 is the most it can read.",
    );
    expect(blockedBy({ ...ready, ticked: 2 })).toBe(
      "Choose at least 3 pictures.",
    );
    expect(blockedBy({ ...ready, access: { ...ready.access, left: 0 } })).toBe(
      "The limit of 20 drafts a day is used up. Try again later.",
    );
    expect(
      blockedBy({ ...ready, access: { faces: true, drafting: false } }),
    ).toBe("Drafting isn't set up (no Bedrock access).");
    for (const more of [
      { uploading: true },
      { words: 1501 },
      { canFill: false },
    ])
      expect(blockedBy({ ...ready, ...more })).not.toBeNull();
    expect(draftProblem("declined")).toBe(
      "The model declined to write about these pictures.",
    );
  });

  it("says what was filled and what was left", () => {
    const form = event();
    const choices = choicesOf(form, album(2), []);
    const land = (more: Partial<Draft>) =>
      landedText(landingOf(form, choices, [], draft(more)));
    expect(land({ pictures: [words("P01"), words("P02")] })).toBe(
      "2 pictures chosen and written. Read them, then save.",
    );
    expect(land({ story: "We came early." })).toBe(
      "The story is in. Read it, then save.",
    );
    expect(land({})).toBe("Nothing was filled.");
    expect(checkText({ why: "fact", field: "heading", text: "Marie" })).toBe(
      "I left the heading empty. It said “Marie”, which is not in what you wrote.",
    );
  });
});
