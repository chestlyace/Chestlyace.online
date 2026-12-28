import { describe, expect, it } from "vitest";
import { answerSchema, draftFrom } from "./answer";
import { invents, knownFrom, withCapitals } from "./facts";
import { readDraftRequest, type DraftRequest } from "./request";
import { markedStory } from "./story";

// The rules no draft can break (content-schema.md §5b), each against an answer that tries
// to. The event, the people and the words are invented.

const WORDS =
  "I came early with Awa. We built a small robot. The hall was full by noon and nobody left.";

const picture = (id: string, more: object = {}) => ({
  id,
  url: `https://res.cloudinary.com/demo/image/upload/v1/portfolio/community/${id}.webp`,
  width: 1500,
  height: 1000,
  inEvent: false,
  ...more,
});
const press = (more: object = {}): DraftRequest => {
  const request = readDraftRequest({
    title: "Example Conf",
    dates: "3 to 5 March 2027",
    place: "Sampletown",
    part: "volunteer",
    role: "Photographer",
    words: WORDS,
    asStory: true,
    keep: 15,
    pictures: ["P01", "P02", "P03", "P04"].map((id) => picture(id)),
    ...more,
  });
  if (!request) throw new Error("The request was refused");
  return request;
};
const one = (id: string, more: object = {}) => ({
  id,
  alt: "people talk around a table",
  heading: "the hall fills up",
  line: "",
  tag: "",
  facts: [],
  child: "no",
  goodForWall: false,
  ...more,
});
const answer = (more: object = {}) => ({
  pictures: [one("P02"), one("P01")],
  badge: "P02",
  story: WORDS,
  notes: [],
  ...more,
});
const all = new Set(["P01", "P02", "P03", "P04"]);
const from = (more: object, request = press(), given: Set<string> = all) =>
  draftFrom(request, answer(more), given);

describe("a good answer", () => {
  it("comes back in its order, with its capitals", () => {
    expect(from({})).toEqual({
      pictures: [
        {
          id: "P02",
          alt: "People talk around a table",
          heading: "The hall fills up",
        },
        {
          id: "P01",
          alt: "People talk around a table",
          heading: "The hall fills up",
        },
      ],
      badge: "P02",
      story: WORDS,
      check: [],
    });
  });

  it("has a schema with no place for what is the owner's", () => {
    const names = JSON.stringify(answerSchema(true));
    for (const name of [
      "people",
      "agreed",
      "title",
      "date",
      "place",
      "role",
      "part",
      "slug",
      "video",
      "certificate",
      '"wall"',
      "wallFaces",
      "quote",
      "Fr",
      "ublished",
    ])
      expect(names).not.toContain(name);
    expect(answerSchema(true).required).toContain("story");
    expect(answerSchema(false).required).not.toContain("story");
  });
});

describe("rule 1: it never says who someone is", () => {
  it("empties a text with a name the owner didn't type", () => {
    for (const heading of [
      "Marie opens the day",
      "a word from Marie",
      "waiting for Marie Example",
      "with MARIE at the door",
      "Marie's turn",
      "coffee. Marie pours it",
    ]) {
      const draft = from({ pictures: [one("P01", { heading })] })!;
      expect(draft.pictures[0].heading, heading).toBeUndefined();
      expect(draft.pictures[0].alt).toBe("People talk around a table");
      expect(draft.check, heading).toEqual([
        {
          id: "P01",
          why: "fact",
          field: "heading",
          text: withCapitals(heading),
        },
      ]);
    }
  });

  it("empties it when only the model's own list gives the name away", () => {
    const draft = from({
      pictures: [one("P01", { line: "a word from marie", facts: ["Marie"] })],
    })!;
    expect(draft.pictures[0].line).toBeUndefined();
  });

  it("keeps a name the owner typed, accents or not", () => {
    const pictures = [one("P01", { heading: "Awa builds a robot" })];
    expect(from({ pictures })!.pictures[0].heading).toBe("Awa builds a robot");
    expect(invents("in Sampleville", knownFrom(["Sampléville"]))).toBe(false);
  });

  it("does not put two typed names together into someone new", () => {
    const known = knownFrom(["Awa spoke, then Paul Sample."]);
    expect(invents("a talk by Paul Sample", known)).toBe(false);
    expect(invents("a talk by Awa Sample", known)).toBe(true);
    expect(invents("a talk by Sample", knownFrom(["Awa", "Sample"]))).toBe(
      false,
    );
    expect(invents("Awa Sample", knownFrom(["Awa", "Sample"]))).toBe(true);
  });

  it("does not name anyone in a doubt either", () => {
    const notes = [
      { id: "P01", text: "the badge reads Marie Example" },
      { id: "", text: "is this Marie?" },
      { id: "P02", text: "the light is poor" },
    ];
    expect(from({ notes })!.check).toEqual([
      { id: "P01", why: "unsure" },
      { id: "P02", why: "unsure", text: "The light is poor" },
    ]);
  });
});

describe("rule 2: it cannot touch what is the owner's", () => {
  it("refuses an answer with any other field", () => {
    for (const extra of [
      { people: [{ name: "Awa", agreed: true }] },
      { agreed: true },
      { title: "Another" },
      { isPublished: true },
    ])
      expect(from(extra), JSON.stringify(extra)).toBeNull();
    for (const extra of [
      { wall: "close" },
      { wallFaces: [] },
      { quote: "Hello" },
      { headingFr: "Bonjour" },
      { focusX: 0.2 },
    ])
      expect(
        from({ pictures: [one("P01", extra)] }),
        JSON.stringify(extra),
      ).toBeNull();
    for (const broken of [null, "text", [], {}, { pictures: [] }])
      expect(draftFrom(press(), broken, all)).toBeNull();
  });

  it("has no place for the people met in what it is asked either", () => {
    const body = { ...press(), people: [{ name: "Awa", agreed: false }] };
    expect(readDraftRequest(body)).toBeNull();
    expect(readDraftRequest(press())).not.toBeNull();
  });
});

describe("rule 3: it changes no word of the story", () => {
  it("takes the empty lines and at most two stars", () => {
    expect(
      markedStory(
        WORDS,
        "I came early with Awa.\n\nWe built a *small robot.*\n\nThe hall was *full by noon* and *nobody left*.",
      ),
    ).toEqual({
      changed: false,
      story:
        "I came early with Awa.\n\nWe built a *small robot.*\n\nThe hall was *full by noon* and nobody left.",
    });
  });

  it("uses the words as typed when one differs", () => {
    for (const story of [
      WORDS.replace("small", "tiny"),
      WORDS.replace("early ", ""),
      `${WORDS} It was great.`,
      WORDS.replace("nobody", "no body"),
      WORDS.replace("noon", "Noon"),
      "",
    ]) {
      const draft = from({ story })!;
      expect(draft.story, story).toBe(WORDS);
      expect(draft.check).toEqual([{ why: "story" }]);
    }
  });

  it("drops a star that is alone, too long, or across two screens", () => {
    for (const story of [
      WORDS.replace("small", "*small"),
      `*${WORDS}*`,
      WORDS.replace("Awa. We", "*Awa.\n\nWe*").replace("\n\n", " "),
      WORDS.replace("robot", "ro*bo*t"),
    ])
      expect(markedStory(WORDS, story)).toEqual({
        story: story.startsWith("I came early with *Awa")
          ? WORDS.replace("Awa. We", "*Awa. We*")
          : WORDS,
        changed: false,
      });
    expect(
      markedStory(WORDS, WORDS.replace("Awa. We", "*Awa.\n\nWe*")).story,
    ).toBe(WORDS.replace("Awa. We", "Awa.\n\nWe"));
  });

  it("leaves the owner's own stars, empty lines and spaces", () => {
    const typed = "I met *my people*.\n\nWe ate\u00a0! Then home.";
    expect(
      markedStory(typed, "I met *my people*. We ate ! Then home."),
    ).toEqual({ story: typed, changed: false });
    expect(
      markedStory(typed, "I met *my people*. We ate !\n\nThen *home*."),
    ).toEqual({ story: typed, changed: true });
  });

  it("gives no story that wasn't asked for", () => {
    const off = press({ asStory: false });
    expect(draftFrom(off, answer(), all)).toBeNull();
    const { story, ...rest } = answer();
    void story;
    expect(draftFrom(off, rest, all)!.story).toBeUndefined();
    expect(draftFrom(press({ words: " " }), rest, all)!.story).toBeUndefined();
  });
});

describe("rule 4: it invents no fact", () => {
  const known = knownFrom([
    WORDS,
    "Example Conf",
    "3 to 5 March 2027",
    "about 1,200 people and two talks",
  ]);

  it("finds a number, a date, a name or a quote that wasn't typed", () => {
    for (const text of [
      "300 people in the hall",
      "three hundred people",
      "a team of four",
      "4 March, early",
      "in March 2026",
      "one morning in April",
      "April at last",
      "a talk on Kubernetes",
      "a word from the CEO",
      "the Example Summit",
      "the 7th edition",
      "the third talk",
      "10:30, doors open",
      '"we are home"',
      "“we are home”",
      "« chez nous »",
      "she says 'we are home'",
      "someone said ‘hello’ there",
    ])
      expect(invents(text, known), text).toBe(true);
  });

  it("lets through what was typed and ordinary words", () => {
    for (const text of [
      "the hall is full by noon",
      "Awa and a small robot",
      "Example Conf, 3 March 2027",
      "5 March, early",
      "1200 people, 2 talks",
      "two talks",
      "March",
      "I came early, and I'm still here",
      "The hall fills up. People find a seat",
      "one last photo",
      "a T-shirt and a Q&A",
      "the speakers' table, the guests' chairs",
      "it's Awa's robot",
    ])
      expect(invents(text, known), text).toBe(false);
  });

  it("knows a picture's own texts, for that picture only", () => {
    const request = press({
      pictures: [
        picture("P01", { caption: "The Kubernetes corner" }),
        picture("P02"),
      ],
    });
    const heading = "the Kubernetes corner";
    const draft = from(
      { pictures: [one("P01", { heading }), one("P02", { heading })] },
      request,
    )!;
    expect(draft.pictures.map((p) => p.heading)).toEqual([
      "The Kubernetes corner",
      undefined,
    ]);
  });

  it("empties a text that is too long, and says so", () => {
    const heading = "very ".repeat(20).trim();
    const draft = from({ pictures: [one("P01", { heading })] })!;
    expect(draft.pictures[0].heading).toBeUndefined();
    expect(draft.check[0]).toMatchObject({ why: "long", field: "heading" });
  });
});

describe("rule 5: it chooses only from the pictures it was given", () => {
  it("drops unknown, repeated and unread ones, and any over the number", () => {
    const pictures = ["P09", "P03", "P03", "P04", "P01", "P02"].map((id) =>
      one(id),
    );
    const draft = from(
      { pictures, badge: "P09" },
      press({ keep: 2 }),
      new Set(["P01", "P02", "P03"]),
    )!;
    expect(draft.pictures.map(({ id }) => id)).toEqual(["P03", "P01"]);
    expect(draft.badge).toBeUndefined();
    expect(draft.check).toEqual([{ id: "P04", why: "unread" }]);
  });

  it("chooses none when the event is full", () => {
    expect(from({}, press({ keep: 0 }))!.pictures).toEqual([]);
  });
});

describe("rule 6: children", () => {
  it("leaves out a new close-up, and never puts one on the badge", () => {
    const draft = from({
      pictures: [
        one("P01", { child: "close-up" }),
        one("P02", { child: "in-the-picture", goodForWall: true }),
        one("P03", { alt: "a boy holds a robot" }),
      ],
      badge: "P02",
    })!;
    expect(draft.pictures.map(({ id }) => id)).toEqual(["P02", "P03"]);
    expect(draft.pictures[0].wall).toBeUndefined();
    expect(draft.badge).toBeUndefined();
    expect(draft.check).toEqual([
      { id: "P01", why: "child-close" },
      { id: "P02", why: "child" },
      { id: "P03", why: "child" },
    ]);
    for (const badge of ["P01", "P03", "P04"])
      expect(
        from({
          pictures: draft.pictures.map(({ id }) =>
            one(id, { child: "close-up" }),
          ),
          badge,
        })!.badge,
      ).toBeUndefined();
  });

  it("leaves one the owner put in the event where it is", () => {
    const request = press({ pictures: [picture("P01", { inEvent: true })] });
    const draft = from(
      { pictures: [one("P01", { child: "close-up" })], badge: "P01" },
      request,
    )!;
    expect(draft.pictures.map(({ id }) => id)).toEqual(["P01"]);
    expect(draft.badge).toBeUndefined();
    expect(draft.check).toEqual([{ id: "P01", why: "child" }]);
  });
});

describe("rule 8: the wall stays off", () => {
  it("only says that a picture would be good for it", () => {
    const draft = from({ pictures: [one("P01", { goodForWall: true })] })!;
    expect(draft.pictures[0].wall).toBe(true);
  });
});

describe("rule 10: empty fields only", () => {
  const request = press({
    pictures: [
      picture("P01"),
      picture("P02", { inEvent: true, heading: "Mine", alt: "Mine too" }),
      picture("P03", {
        inEvent: true,
        heading: "A",
        alt: "B",
        line: "C",
        tag: "D",
      }),
      picture("P04", { alt: "From the album" }),
    ],
  });
  const texts = {
    heading: "other",
    alt: "other",
    line: "a line",
    tag: "a tag",
  };

  it("gives nothing for a field that has text, and keeps the event's order", () => {
    const pictures = ["P04", "P03", "P02"].map((id) => one(id, texts));
    expect(from({ pictures }, request)!.pictures).toEqual([
      { id: "P02", line: "A line", tag: "A tag" },
      { id: "P04", heading: "Other", line: "A line", tag: "A tag" },
    ]);
  });

  it("writes over one picture when asked to, and nothing else", () => {
    const again = press({ ...request, only: "P03" });
    const { story, ...rest } = answer({
      pictures: [
        one("P01", texts),
        one("P03", { ...texts, goodForWall: true }),
      ],
      badge: "P03",
    });
    void story;
    expect(draftFrom(again, rest, new Set(["P03"]))).toEqual({
      pictures: [
        {
          id: "P03",
          alt: "Other",
          heading: "Other",
          line: "A line",
          tag: "A tag",
        },
      ],
      check: [],
    });
  });
});

describe("withCapitals", () => {
  it("starts each sentence with one and leaves names alone", () => {
    expect(withCapitals("the hall fills. people sit")).toBe(
      "The hall fills. People sit",
    );
    expect(withCapitals("iPhone photos")).toBe("iPhone photos");
    expect(withCapitals("élan")).toBe("Élan");
    expect(withCapitals("")).toBe("");
  });
});
