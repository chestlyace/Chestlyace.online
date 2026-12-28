import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import type { CommunityPerson } from "@/db/schema";
import {
  createRow,
  deleteRow,
  getCommunitySettings,
  getRow,
  listRows,
  reorderRows,
  updateCommunitySettings,
  updateRow,
  type Row,
} from "@/lib/admin/api";
import type { Database } from "@/lib/db";
import { createSessionToken } from "@/lib/admin/session";
import {
  getCommunityContact,
  getCommunityCopy,
  listCommunitySocials,
  listPublishedCommunityEvents,
} from "./data";
import { toPublicEvent, type CommunityEventRow } from "./public";
import { getCommunityPreview } from "./preview";

const SECRET = "a-long-enough-secret-for-testing-0123456789";
let db: Database;
const revalidate = vi.fn();
const cachedReads: { key: string[]; tags: string[] }[] = [];

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "admin_session"
        ? { value: createSessionToken(SECRET) }
        : undefined,
  }),
}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({}),
}));
vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => revalidate(...args),
  unstable_cache: (
    fn: unknown,
    key: string[],
    { tags }: { tags: string[] },
  ) => {
    cachedReads.push({ key, tags });
    return fn;
  },
}));
vi.mock("@/lib/db", async (original) => ({
  ...(await original<typeof import("@/lib/db")>()),
  getDb: () => db,
}));

beforeAll(async () => {
  vi.stubEnv("SESSION_SECRET", SECRET);
  const instance = drizzle(new PGlite(), { schema });
  await migrate(instance, { migrationsFolder: "db/migrations" });
  db = instance;
}, 30_000);

beforeEach(async () => {
  revalidate.mockClear();
  await db.delete(schema.communityEvents);
  await db.delete(schema.communitySettings);
  await db.delete(schema.photoEvents);
  await db.delete(schema.socials);
});

const owner = { writer: "owner" } as const;
const url = (name: string) =>
  `https://res.cloudinary.com/x/image/upload/${name}.jpg`;
const pic = (name: string, extra: object = {}) => ({
  url: url(name),
  width: 1200,
  height: 800,
  alt: `${name} alt`,
  ...extra,
});
const draft = {
  title: "Example Meetup",
  slug: "example-meetup",
  startDate: "2027-03-03",
};
const paper = {
  url: url("paper"),
  width: 1800,
  height: 1260,
  title: "Certificate of Participation",
  shown: true,
};
const ready = {
  ...draft,
  badgeName: "Example",
  role: "Attendee",
  story: "It was a good day.",
};

async function add(body: object): Promise<Row> {
  const result = await createRow(db, "community-events", body, owner);
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.row;
}
const change = (id: number, body: object, by: object = owner) =>
  updateRow(db, "community-events", id, body, by);
const people = (row: Row) => row.people as CommunityPerson[];

/** All that the public site can read, in both languages, as it is sent out. */
async function everythingPublic() {
  const cache = await import("./cache");
  return JSON.stringify([
    await cache.getCachedCommunityEvents("en"),
    await cache.getCachedCommunityEvents("fr"),
    await cache.getCachedCommunityCopy("en"),
    await cache.getCachedCommunityCopy("fr"),
    await cache.getCachedCommunityContact(),
    await cache.getCachedCommunitySocials(),
  ]);
}

/** The home and the event's page in both languages, with all they send. */
async function pages(slug: string) {
  const { default: Home } =
    await import("@/app/sites/community/[lang]/(home)/(rack)/page");
  const { default: Event } =
    await import("@/app/sites/community/[lang]/events/[slug]/page");
  const sent: string[] = [];
  for (const lang of ["en", "fr"]) {
    const params = Promise.resolve({ lang, slug });
    const searchParams = Promise.resolve({});
    for (const page of [
      await Home({ params, searchParams }),
      await Event({ params, searchParams }),
    ])
      sent.push(renderToStaticMarkup(page), JSON.stringify(page.props));
  }
  return sent.join("\n");
}

describe("saving an event", () => {
  it("takes a draft with only a name and a date, unpublished", async () => {
    expect(await add(draft)).toMatchObject({
      isPublished: false,
      badgeStyle: 1,
      badgeName: "",
      role: "",
      screens: [],
      people: [],
      place: null,
      videoUrl: null,
    });
    expect(await listPublishedCommunityEvents(db)).toEqual([]);
  });

  it("takes a date in words instead of a day, and needs one of the two", async () => {
    const undated = { title: draft.title, slug: draft.slug };
    expect(await add({ ...undated, dateLabel: "2019 or 2020" })).toMatchObject({
      startDate: null,
      dateLabel: "2019 or 2020",
    });
    expect(
      await createRow(db, "community-events", { ...undated, slug: "b" }, owner),
    ).toMatchObject({ ok: false, fields: { startDate: expect.any(String) } });
  });

  it("checks the dates against each other, also when only one changes", async () => {
    const { id } = await add({ ...draft, endDate: "2027-03-05" });
    expect(await change(id, { startDate: "2027-03-06" })).toMatchObject({
      fields: { endDate: expect.any(String) },
    });
    expect(
      await change(id, { startDate: null, dateLabel: "2027" }),
    ).toMatchObject({ fields: { endDate: expect.any(String) } });
    expect(await change(id, { startDate: null })).toMatchObject({ ok: false });
    expect(await change(id, { endDate: null })).toMatchObject({ ok: true });
  });

  it("refuses what does not fit", async () => {
    const many = (n: number) =>
      Array.from({ length: n }, (_, i) => pic(`p${i}`));
    for (const bad of [
      { badgeName: "x".repeat(29) },
      { badgeNote: "x".repeat(31) },
      { badgeStyle: 10 },
      { startDate: "2027-13-45" },
      { screens: many(31) },
      { screens: [pic("a", { focusX: 1.1 })] },
      { screens: [pic("a", { focusSize: 0.09 })] },
      { screens: [pic("a", { focusSize: 0.61 })] },
      { screens: [pic("a", { wall: "huge" })] },
      { screens: [pic("a", { viewX: 1.1 })] },
      { screens: [pic("a", { wallFaces: [{ x: 0.5, y: 0.5, size: 0.09 }] })] },
      { screens: [pic("a", { wallFaces: [{ x: 1.5, y: 0.5, size: 0.3 }] })] },
      {
        screens: [
          pic("a", { wallFaces: Array(4).fill({ x: 0.5, y: 0.5, size: 0.3 }) }),
        ],
      },
      { screens: [pic("a", { secret: 1 })] },
      { screens: [pic("a", { url: "javascript:alert(1)" })] },
      { videoUrl: "https://videos.example/1" },
      { story: "x".repeat(3001) },
      { certificate: { ...paper, title: "" } },
      { certificate: { ...paper, as: "x".repeat(31) } },
      { certificate: { ...paper, shown: undefined } },
      { certificate: { ...paper, url: "javascript:alert(1)" } },
      {
        certificate: { ...paper, word: { x: 0.5, y: 2, width: 1, height: 1 } },
      },
      { certificate: { ...paper, number: "123" } },
      { people: Array.from({ length: 13 }, () => ({ name: "N" })) },
      { people: [{ name: "" }] },
      { people: [{ name: "N", link: "http://insecure.example" }] },
      { people: [{ name: "N", agreed: "yes" }] },
      { photoEventId: 999_999 },
      { translations: { fr: { badgeName: "x".repeat(29) } } },
      { unknown: true },
    ])
      expect(
        await createRow(db, "community-events", { ...draft, ...bad }, owner),
        JSON.stringify(bad).slice(0, 80),
      ).toMatchObject({ ok: false, status: 422 });
  });

  it("keeps a picture's focus point, the centre when none was set", async () => {
    const row = await add({
      ...draft,
      screens: [pic("a"), pic("b", { focusX: 0, focusY: 1, wall: "close" })],
    });
    expect(row.screens).toMatchObject([
      { focusX: 0.5, focusY: 0.5 },
      { focusX: 0, focusY: 1, wall: "close" },
    ]);
  });

  it("keeps how much to frame, and stores nothing when it was never set", async () => {
    const row = await add({
      ...draft,
      screens: [pic("a"), pic("b", { focusSize: 0.4 })],
    });
    const screens = row.screens as object[];
    expect(screens[0]).not.toHaveProperty("focusSize");
    expect(screens[1]).toMatchObject({ focusSize: 0.4 });
    expect(
      toPublicEvent(row as CommunityEventRow, "en", null).screens.map(
        (s) => s.focusSize,
      ),
    ).toEqual([null, 0.4]);
  });

  it("keeps the wall's faces and the view, and always gives a list of faces", async () => {
    const wallFaces = [{ x: 0.2, y: 0.4, size: 0.45 }];
    const row = await add({
      ...draft,
      screens: [pic("a"), pic("b", { viewX: 0.6, viewY: 0.4, wallFaces })],
    });
    const screens = row.screens as object[];
    expect(screens[0]).not.toHaveProperty("viewX");
    expect(screens[0]).not.toHaveProperty("wallFaces");
    expect(screens[1]).toMatchObject({ viewX: 0.6, viewY: 0.4, wallFaces });
    expect(
      toPublicEvent(row as CommunityEventRow, "en", null).screens,
    ).toMatchObject([
      { viewX: null, viewY: null, wallFaces: [] },
      { viewX: 0.6, viewY: 0.4, wallFaces },
    ]);
  });

  it("says when an address is taken, and reorders and deletes", async () => {
    const a = await add(draft);
    const b = await add({ ...draft, slug: "second" });
    expect(await change(b.id, { slug: draft.slug })).toMatchObject({
      fields: { slug: expect.any(String) },
    });
    await reorderRows(db, "community-events", { ids: [b.id, a.id] });
    expect((await listRows(db, "community-events")).map((r) => r.id)).toEqual([
      b.id,
      a.id,
    ]);
    expect(await deleteRow(db, "community-events", a.id)).toEqual({ ok: true });
    expect(await change(a.id, { title: "Gone" })).toMatchObject({
      status: 404,
    });
  });
});

describe("publishing", () => {
  it("needs a picture, a video, a story or a certificate", async () => {
    const { id } = await add({ ...ready, story: null });
    expect(await change(id, { isPublished: true })).toMatchObject({
      fields: { isPublished: expect.any(String) },
    });
    for (const inside of [
      { screens: [pic("a")] },
      { screens: [], videoUrl: "https://vimeo.com/123456789" },
      { videoUrl: null, story: null, certificate: paper },
      { certificate: null, story: "Words." },
    ])
      expect(await change(id, { ...inside, isPublished: true })).toMatchObject({
        ok: true,
      });
    // Emptying it while it is live is refused too, or keeping only one that is hidden.
    expect(
      await change(id, { story: "", certificate: { ...paper, shown: false } }),
    ).toMatchObject({ ok: false });
    expect(await change(id, { story: "" })).toMatchObject({ ok: false });
    await change(id, { certificate: null });
    expect(await change(id, { story: "", isPublished: false })).toMatchObject({
      ok: true,
    });
  });

  it("needs a description on every picture, a badge name and a role or a part", async () => {
    const { id } = await add({
      ...draft,
      screens: [pic("a"), pic("b", { alt: "" })],
      people: [{ name: "Example Person", photo: pic("c", { alt: "" }) }],
    });
    expect(await change(id, { isPublished: true })).toMatchObject({
      fields: {
        screens: "Describe picture 2 before publishing.",
        people: "Describe the picture of person 1 before publishing.",
        badgeName: expect.any(String),
        role: expect.any(String),
      },
    });
    await change(id, { part: "attendee" });
    const still = await change(id, { isPublished: true });
    expect(still).toMatchObject({ fields: { badgeName: expect.any(String) } });
    expect(still).not.toHaveProperty("fields.role");
  });
});

describe("the ribbon", () => {
  it("is one of five words or nothing, for the server and the database", async () => {
    const { id, part } = await add(draft);
    expect(part).toBeNull();
    for (const wrong of [{ part: "boss" }, { partFr: "x".repeat(17) }])
      expect(await change(id, wrong)).toMatchObject({ ok: false });
    expect(await change(id, { part: "" })).toMatchObject({ ok: true });
    await expect(
      db.execute(`UPDATE community_events SET part = 'boss' WHERE id = ${id}`),
    ).rejects.toThrow();
  });

  it("reaches the site as a word in the page's language", async () => {
    const { id } = await add({ ...ready, isPublished: true });
    const shown = async (lang: "en" | "fr") =>
      (await listPublishedCommunityEvents(db, lang))[0];
    expect((await shown("en")).ribbon).toBeNull();
    await change(id, { part: "organiser", partFr: "Organisatrice" });
    expect((await shown("en")).ribbon).toEqual({
      kind: "organiser",
      text: "Organiser",
    });
    const french = await shown("fr");
    expect(french.ribbon?.text).toBe("Organisatrice");
    expect(french).not.toHaveProperty("part");
    expect(french).not.toHaveProperty("partFr");
    await change(id, { partFr: null });
    expect((await shown("fr")).ribbon?.text).toBe("Organiser");
  });

  it("is in the badge's label, before what I did there", async () => {
    const { rackBadge } = await import("./rackBadge");
    const { getMessages } = await import("@/content/messages");
    const { id } = await add({
      ...ready,
      role: "Tech Photographer",
      isPublished: true,
    });
    const badge = async () =>
      rackBadge(
        (await listPublishedCommunityEvents(db))[0],
        "en",
        getMessages("en").community,
      );
    expect((await badge()).label).toBe(
      "Example Meetup, Tech Photographer. Open badge",
    );
    await change(id, { part: "volunteer" });
    expect(await badge()).toMatchObject({
      label: "Example Meetup, Volunteer, Tech Photographer. Open badge",
      role: "Tech Photographer",
    });
    // Nothing else to say: the ribbon's word is the large one on the back.
    await change(id, { role: "" });
    expect(await badge()).toMatchObject({
      label: "Example Meetup, Volunteer. Open badge",
      role: "Volunteer",
    });
  });
});

describe("a person I met", () => {
  // Nothing of a person may show, not only the name.
  const planted = {
    name: "PLANTED-name",
    who: "PLANTED-who",
    whoFr: "PLANTED-whoFr",
    how: "PLANTED-how",
    howFr: "PLANTED-howFr",
    photo: pic("PLANTED-photo", { altFr: "PLANTED-altFr" }),
    link: "https://planted.example/PLANTED-link",
  };
  const other = { name: "Someone Else", agreed: true };

  it("is public only while the owner says they agreed", async () => {
    const row = await add({
      ...ready,
      isPublished: true,
      people: [planted, other],
    });
    expect(people(row).map((p) => p.agreed)).toEqual([false, true]);
    expect(await everythingPublic()).not.toMatch(/PLANTED/i);
    expect(await everythingPublic()).toContain("Someone Else");

    const [person, rest] = people(row);
    await change(row.id, { people: [{ ...person, agreed: true }, rest] });
    expect(await everythingPublic()).toContain("PLANTED-name");

    await change(row.id, { people: [{ ...person, agreed: false }, rest] });
    expect(await everythingPublic()).not.toMatch(/PLANTED/i);
  });

  it("is on no page until the owner says they agreed", async () => {
    const row = await add({ ...ready, isPublished: true, people: [planted] });
    const slug = String(row.slug);
    const [person] = people(row);
    expect(await pages(slug)).not.toMatch(/PLANTED/i);
    await change(row.id, { people: [{ ...person, agreed: true }] });
    expect(await pages(slug)).toContain("PLANTED-name");
    await change(row.id, { people: [{ ...person, agreed: false }] });
    expect(await pages(slug)).not.toMatch(/PLANTED/i);
  });

  it("leaves no trace: no mark, no id, no count of the others", async () => {
    const row = await add({
      ...ready,
      isPublished: true,
      people: [planted, other],
    });
    const [event] = await listPublishedCommunityEvents(db);
    expect(event.people).toEqual([
      { name: "Someone Else", who: null, how: null, photo: null, link: null },
    ]);
    const sent = JSON.stringify(event);
    expect(sent).not.toContain("agreed");
    for (const { id } of people(row)) expect(sent).not.toContain(id);
  });

  it("is not shown for anything but a plain yes in the database", async () => {
    const row = await add({ ...ready, isPublished: true });
    for (const agreed of ["true", 1, null, undefined, {}]) {
      await db
        .update(schema.communityEvents)
        .set({ people: [{ ...planted, id: "x", agreed } as never] })
        .where(eq(schema.communityEvents.id, row.id));
      expect(await everythingPublic()).not.toMatch(/PLANTED/i);
    }
  });

  it("keeps their id through an edit; ids that are not the event's are replaced", async () => {
    const row = await add({ ...draft, people: [{ ...other, id: "mine" }] });
    const [{ id }] = people(row);
    expect(id).not.toBe("mine");
    const saved = await change(row.id, {
      people: [
        { ...other, id, name: "New Name" },
        { ...other, id },
        { ...other, id: "made-up" },
      ],
    });
    if (!saved.ok) throw new Error("not saved");
    const ids = people(saved.row).map((p) => p.id);
    expect(ids[0]).toBe(id);
    expect(new Set(ids).size).toBe(3);
    expect(ids).not.toContain("made-up");
  });

  it("is in the owner's preview, marked, and still not public", async () => {
    const { id } = await add({
      ...ready,
      isPublished: true,
      people: [{ name: "Example Person", who: "A friend", whoFr: "Un ami" }],
    });
    expect((await getCommunityPreview(db, id, "fr"))?.people).toEqual([
      {
        name: "Example Person",
        who: "Un ami",
        how: null,
        photo: null,
        link: null,
        agreed: false,
      },
    ]);
    const [shown] = await listPublishedCommunityEvents(db);
    expect(shown.people).toEqual([]);
    expect(await getCommunityPreview(db, id + 1, "en")).toBeNull();
  });

  it("can only be agreed by the owner, never by an agent", async () => {
    // Without saying who writes, a write is an agent's.
    for (const agreed of [true, false])
      expect(
        await createRow(db, "community-events", {
          ...draft,
          people: [{ name: "N", agreed }],
        }),
      ).toMatchObject({
        ok: false,
        fields: { people: expect.stringContaining("Only the owner") },
      });

    const row = await add({
      ...draft,
      people: [{ ...planted, agreed: true }, other],
    });
    const asSent = people(row).map((person) => {
      const sent: Partial<CommunityPerson> = { ...person };
      delete sent.agreed;
      return sent;
    });
    const agreedNow = async () =>
      people((await getRow(db, "community-events", row.id))!).map(
        (p) => p.agreed,
      );

    await change(row.id, { title: "Another title" }, {});
    await change(row.id, { people: asSent }, {});
    expect(await agreedNow()).toEqual([true, true]);

    // One changed, one new under an agreed person's name.
    await change(
      row.id,
      {
        people: [
          { ...asSent[0], how: "Other words" },
          asSent[1],
          { name: other.name },
        ],
      },
      {},
    );
    expect(await agreedNow()).toEqual([false, true, false]);
  });
});

describe("a certificate", () => {
  const planted = {
    ...paper,
    url: url("PLANTED-paper"),
    title: "PLANTED-title",
    as: "PLANTED-as",
    asFr: "PLANTED-asFr",
    issuer: "PLANTED-issuer",
    date: "PLANTED-date",
    dateFr: "PLANTED-dateFr",
    word: { x: 0.5, y: 0.5, width: 0.1, height: 0.04 },
    shown: false,
  };

  it("is on the site only while it is shown, and leaves no trace when not", async () => {
    const row = await add({ ...ready, isPublished: true });
    const slug = String(row.slug);
    const everything = async () => [
      await everythingPublic(),
      await pages(slug),
      JSON.stringify(await listPublishedCommunityEvents(db, "fr")),
    ];
    const without = await everything();
    await change(row.id, { certificate: planted });
    // The very same as an event that never had one.
    expect(await everything()).toEqual(without);
    await change(row.id, { certificate: { ...planted, shown: true } });
    for (const sent of await everything()) expect(sent).toContain("PLANTED");
    expect((await everything())[1]).toMatch(/PLANTED-asFr[^]*PLANTED-dateFr/);
    await change(row.id, { certificate: planted });
    expect(await everything()).toEqual(without);
  });

  it("is not shown for anything but a plain yes in the database", async () => {
    const row = await add({ ...ready, isPublished: true });
    for (const shown of ["true", 1, null, undefined, {}]) {
      await db
        .update(schema.communityEvents)
        .set({ certificate: { ...planted, shown } as never })
        .where(eq(schema.communityEvents.id, row.id));
      expect(await everythingPublic()).not.toMatch(/PLANTED/i);
    }
  });

  it("has a section on the home only when there is one, in the badges' order", async () => {
    const hung = (html: string) =>
      [...html.matchAll(/class="certificate-hung"/g)].length;
    const events = [];
    for (const slug of ["one", "two", "three"])
      events.push(await add({ ...ready, slug, isPublished: true }));
    const section = 'id="certificates"';
    const home = async () => pages("one");
    const none = await home();
    expect(hung(none)).toBe(0);
    expect(none).not.toContain(section);

    // Two languages, so each is there twice.
    await change(events[2].id, { certificate: { ...paper, title: "Third" } });
    const one = await home();
    expect(hung(one)).toBe(2);
    expect(one).toContain(section);

    await change(events[0].id, { certificate: { ...paper, title: "First" } });
    await change(events[1].id, {
      certificate: { ...paper, title: "Second", shown: false },
    });
    const many = await home();
    expect(hung(many)).toBe(4);
    expect(many).not.toContain("Second");
    expect(many.indexOf("First")).toBeLessThan(many.indexOf("Third"));
  });

  it("changes nothing in how the owner took part, nor the other way", async () => {
    const { id } = await add({
      ...ready,
      part: "speaker",
      isPublished: true,
      certificate: { ...paper, as: "volunteer" },
    });
    const read = async () => (await listPublishedCommunityEvents(db))[0];
    expect(await read()).toMatchObject({
      ribbon: { kind: "speaker" },
      certificate: { as: "volunteer" },
    });
    await change(id, { certificate: paper });
    expect((await read()).certificate?.as).toBeNull();
  });
});

describe("what the public site reads", () => {
  it("is the published events in order, in the visitor's language", async () => {
    await add({ ...draft, slug: "hidden" });
    await add({
      ...ready,
      isPublished: true,
      place: "Example City",
      screens: [pic("a", { altFr: "alt français", heading: "Hello" })],
      videoUrl: "https://youtu.be/abcDEF_12-3",
      translations: { fr: { title: "Rencontre", story: "Une bonne journée." } },
      people: [
        {
          ...{ name: "Someone Else" },
          who: "A friend",
          whoFr: "Un ami",
          agreed: true,
        },
      ],
    });
    const [event, ...more] = await listPublishedCommunityEvents(db, "fr");
    expect(more).toEqual([]);
    expect(event).toMatchObject({
      title: "Rencontre",
      story: "Une bonne journée.",
      place: "Example City",
      screens: [{ alt: "alt français", heading: "Hello", wall: null }],
      video: { provider: "youtube", id: "abcDEF_12-3" },
      people: [{ who: "Un ami" }],
      album: null,
    });
    expect(JSON.stringify(event)).not.toMatch(/Fr"|translations/);
  });

  it("links the Creatives album only while it is published", async () => {
    const [album] = await db
      .insert(schema.photoEvents)
      .values({
        slug: "example-album",
        title: "Example",
        eventDate: "2027-03-03",
        coverUrl: url("cover"),
        coverWidth: 3,
        coverHeight: 2,
        coverAlt: "Cover",
        images: [pic("a"), pic("b")],
        isPublished: false,
      })
      .returning();
    await add({ ...ready, isPublished: true, photoEventId: album.id });
    const read = async () => (await listPublishedCommunityEvents(db))[0].album;
    expect(await read()).toBeNull();
    await db.update(schema.photoEvents).set({ isPublished: true });
    expect(await read()).toEqual({ slug: "example-album", photoCount: 2 });
    await db.delete(schema.photoEvents);
    expect(await read()).toBeNull();
  });

  it("has the invitation's addresses and the socials ticked for Community", async () => {
    expect(await getCommunityContact(db)).toEqual({
      email: null,
      whatsappNumber: null,
    });
    const social = {
      platform: "GitHub",
      url: "https://github.example",
      icon: "github",
    };
    await db
      .insert(schema.socials)
      .values([
        social,
        { ...social, platform: "TikTok", showOn: ["community"] },
      ]);
    expect((await listCommunitySocials(db)).map((s) => s.platform)).toEqual([
      "TikTok",
    ]);
  });
});

describe("the settings", () => {
  it("read as stored, and as the built-in wording on the site", async () => {
    expect(await getCommunitySettings(db)).toMatchObject({
      intro: null,
      heroImage: null,
      marqueeWords: [],
    });
    const before = await getCommunityCopy(db);
    expect(before.intro).not.toBe("");
    expect(before).toMatchObject({ hero: null, marqueeWords: [] });

    const saved = await updateCommunitySettings(db, {
      intro: " Hello ",
      marqueeWords: ["City A", "City B"],
      heroImage: pic("hero", { altFr: "français", focusX: 0.2 }),
      heroPoints: [{ x: 0.1, y: 0.9 }],
      translations: { fr: { intro: "Bonjour" } },
    });
    expect(saved).toMatchObject({ ok: true, row: { intro: "Hello" } });
    expect(await getCommunityCopy(db, "fr")).toMatchObject({
      intro: "Bonjour",
      marqueeWords: ["City A", "City B"],
      hero: {
        alt: "français",
        focusX: 0.2,
        focusY: 0.5,
        points: [{ x: 0.1, y: 0.9 }],
      },
    });
    // Blank goes back to the built-in wording.
    await updateCommunitySettings(db, { intro: "" });
    expect((await getCommunityCopy(db)).intro).toBe(before.intro);
  });

  it("show the owner's English in French only when it is theirs", async () => {
    const french = await getCommunityCopy(db, "fr");
    const english = await getCommunityCopy(db);
    await updateCommunitySettings(db, {
      wallTitle: english.wallTitle,
      inviteTitle: "My own title",
    });
    expect(await getCommunityCopy(db, "fr")).toMatchObject({
      wallTitle: french.wallTitle,
      inviteTitle: "My own title",
    });
  });

  it("refuse what does not fit", async () => {
    for (const bad of [
      {},
      { intro: "x".repeat(161) },
      { marqueeWords: Array.from({ length: 13 }, (_, i) => `City ${i}`) },
      { heroImage: pic("a", { alt: "" }) },
      { heroPoints: [{ x: 2, y: 0 }] },
      { heroPoints: Array.from({ length: 41 }, () => ({ x: 0, y: 0 })) },
      { nope: 1 },
    ])
      expect(await updateCommunitySettings(db, bad)).toMatchObject({
        ok: false,
        status: 422,
      });
  });
});

describe("the admin's routes", () => {
  const call = (method: string, body: unknown) =>
    new Request("https://admin.example/api/admin/x", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const ctx = (params: object) =>
    ({ params: Promise.resolve(params) }) as never;

  it("let the owner say a person agreed, and refresh the site", async () => {
    const { POST } = await import("@/app/api/admin/[resource]/route");
    const { PATCH } = await import("@/app/api/admin/[resource]/[id]/route");
    const resource = "community-events";
    const made = await POST(
      call("POST", { ...draft, people: [{ name: "N", agreed: true }] }),
      ctx({ resource }),
    );
    expect(made.status).toBe(201);
    const { item } = await made.json();
    expect(item.people[0].agreed).toBe(true);
    const saved = await PATCH(
      call("PATCH", { people: [{ ...item.people[0], agreed: false }] }),
      ctx({ resource, id: String(item.id) }),
    );
    expect((await saved.json()).item.people[0].agreed).toBe(false);
    expect(revalidate.mock.calls).toEqual([
      ["community", { expire: 0 }],
      ["community", { expire: 0 }],
    ]);
  });

  it("save the settings and refresh the site", async () => {
    const { GET, PATCH } =
      await import("@/app/api/admin/community-settings/route");
    const saved = await PATCH(call("PATCH", { intro: "Hello" }));
    expect(saved.status).toBe(200);
    expect(revalidate).toHaveBeenCalledWith("community", { expire: 0 });
    const read = await GET(new Request("https://admin.example/x"));
    expect((await read.json()).item).toMatchObject({ id: 1, intro: "Hello" });
  });

  it("refresh what is read from the other sites' tables with those sites", async () => {
    await import("./cache");
    const tags = Object.fromEntries(
      cachedReads
        .filter(({ key }) => key[0] === "community")
        .map(({ key, tags }) => [key[1], tags]),
    );
    expect(tags).toEqual({
      events: ["community", "creatives"],
      copy: ["community"],
      contact: ["community", "portfolio"],
      socials: ["community", "portfolio"],
    });
  });
});
