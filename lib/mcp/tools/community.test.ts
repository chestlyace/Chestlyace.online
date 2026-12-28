import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { createRow, updateRow } from "@/lib/admin/api";
import type { Database } from "@/lib/db";
import { listActivity } from "../activity";
import { connectAs, testDb } from "../testkit";

const refreshed = vi.hoisted(() => [] as string[]);
vi.mock("next/cache", () => ({
  revalidateTag: (tag: string) => refreshed.push(tag),
  unstable_cache: (fn: unknown) => fn,
}));

let db: Database;
beforeAll(async () => {
  db = await testDb();
}, 30_000);
beforeEach(async () => {
  refreshed.length = 0;
  await db.delete(schema.communityEvents);
  await db.delete(schema.communitySettings);
  await db.delete(schema.agentActivity);
  await db.delete(schema.agentTokens);
});

const ALL = ["read", "write", "publish", "delete"];
const event = {
  title: "Example Meetup",
  slug: "example-meetup",
  badgeName: "Example Meetup",
  role: "Attendee",
  dateLabel: "2019 or 2020",
  story: "It rained.",
};
const PERSON = { name: "PLANTED Person", who: "A friend" };
const agreedOf = (row: { people: { agreed: boolean }[] }) =>
  row.people.map(({ agreed }) => agreed);

/** An event as the owner made it in the admin, with two people who agreed. */
async function ownersEvent() {
  const made = await createRow(
    db,
    "community-events",
    {
      ...event,
      people: [
        { ...PERSON, agreed: true },
        { name: "Example Person", agreed: true },
      ],
    },
    { writer: "owner" },
  );
  if (!made.ok) throw new Error("not made");
  return made.row as unknown as {
    id: number;
    people: { id: string; name: string; agreed: boolean }[];
  };
}
/** What an agent sends back: the people without the answer it may not give. */
const sendable = (people: object[]) =>
  people.map((person) => {
    const { agreed, ...rest } = person as { agreed?: boolean };
    void agreed;
    return rest;
  });

describe("Community events (D98)", () => {
  it("adds an event as a draft, whatever the token may do", async () => {
    const { call } = await connectAs(db, ALL);
    const made = await call("community_events_create", {
      data: { ...event, isPublished: true },
    });
    expect(made.error, made.text).toBe(false);
    expect(made.data.isPublished).toBe(false);
    expect(refreshed).toEqual(["community"]);
    const live = await call("community_events_update", {
      id: made.data.id,
      data: { isPublished: true },
    });
    expect(live.data.isPublished).toBe(true);
  });

  it("publishes only with the publish scope, and only what may be published", async () => {
    const writer = await connectAs(db, ["read", "write"]);
    const { data } = await writer.call("community_events_create", {
      data: event,
    });
    const refused = await writer.call("community_events_update", {
      id: data.id,
      data: { isPublished: true },
    });
    expect(refused.text).toMatch(/publish scope/);
    const publisher = await connectAs(db, ALL);
    const empty = await publisher.call("community_events_update", {
      id: data.id,
      data: { isPublished: true, story: null },
    });
    expect(empty.text).toMatch(
      /Add a picture, a video, a story or a certificate/,
    );
  });

  it("reads and writes how the owner took part", async () => {
    const { call } = await connectAs(db, ALL);
    const made = await call("community_events_create", {
      data: { ...event, part: "speaker", partFr: "Intervenant" },
    });
    expect(made.data).toMatchObject({ part: "speaker", partFr: "Intervenant" });
    const wrong = await call("community_events_update", {
      id: made.data.id,
      data: { part: "boss" },
    });
    expect(wrong.text).toContain("Choose how you took part.");
    const { data } = await call("community_events_get", { id: made.data.id });
    expect(data).toMatchObject({ part: "speaker", role: "Attendee" });
  });

  it("reads and writes the certificate, and says what never to guess", async () => {
    const { call, client } = await connectAs(db, ALL);
    const certificate = {
      url: "https://example.com/paper.jpg",
      width: 1800,
      height: 1260,
      title: "Certificate of Participation",
      shown: true,
    };
    const made = await call("community_events_create", {
      data: { ...event, part: "speaker", certificate },
    });
    expect(made.error, made.text).toBe(false);
    const { data } = await call("community_events_get", { id: made.data.id });
    expect(data.certificate).toEqual(certificate);
    const wrong = await call("community_events_update", {
      id: made.data.id,
      data: { certificate: { ...certificate, number: "PLANTED" } },
    });
    expect(wrong.error).toBe(true);
    const list = JSON.stringify(await client.listTools());
    expect(list).toContain("whose private parts");
    expect(list).toContain("never guess `as`");
  });

  it("never lets an agent say that a person agreed", async () => {
    const { call } = await connectAs(db, ALL);
    for (const agreed of [true, false]) {
      const people = [{ ...PERSON, agreed }];
      const made = await call("community_events_create", {
        data: { ...event, people },
      });
      expect(made.error).toBe(true);
      expect(made.text).toContain(
        "Only the owner can say a person agreed, in the admin.",
      );
    }
    const made = await call("community_events_create", {
      data: { ...event, people: [PERSON] },
    });
    expect(agreedOf(made.data)).toEqual([false]);
    const changed = await call("community_events_update", {
      id: made.data.id,
      data: { people: [{ ...made.data.people[0], agreed: true }] },
    });
    expect(changed.error).toBe(true);
  });

  it("keeps the owner's answer for a person left alone, and drops it on a change", async () => {
    const { id, people } = await ownersEvent();
    const { call } = await connectAs(db, ALL);
    const [first, second] = sendable(people);
    const kept = await call("community_events_update", {
      id,
      data: { people: [first, second] },
    });
    expect(agreedOf(kept.data)).toEqual([true, true]);
    const changed = await call("community_events_update", {
      id,
      data: {
        people: [{ ...first, how: "At the door" }, second, { name: "New" }],
      },
    });
    expect(agreedOf(changed.data)).toEqual([false, true, false]);
  });

  it("lists how many people there are, and names them only in get", async () => {
    const { id } = await ownersEvent();
    const { call } = await connectAs(db, ["read"]);
    const list = await call("community_events_list");
    expect(list.data.items[0].peopleCount).toBe(2);
    expect(list.text).not.toContain("PLANTED");
    const one = await call("community_events_get", { id });
    expect(agreedOf(one.data)).toEqual([true, true]);
  });

  it("never writes a person's name in the Activity log", async () => {
    const { id, people } = await ownersEvent();
    const { call } = await connectAs(db, ALL);
    await call("community_events_get", { id });
    await call("community_events_update", {
      id,
      data: { people: sendable(people) },
    });
    // Refusals about people: an answer that is not the agent's, a picture not described.
    await call("community_events_update", { id, data: { people } });
    const photo = { url: "https://example.com/a.jpg", width: 10, height: 10 };
    const undescribed = await call("community_events_update", {
      id,
      data: { isPublished: true, people: [{ ...PERSON, photo }] },
    });
    expect(undescribed.text).toContain("Describe the picture of person 1");
    await call("community_events_delete", { id, confirm: "PLANTED" });
    await call("community_events_delete", { id, confirm: event.title });
    const log = await listActivity(db);
    expect(log).toHaveLength(6);
    expect(JSON.stringify(log)).not.toContain("PLANTED");
  });

  it("does not describe `agreed` as a field", async () => {
    const { call } = await connectAs(db, ["read"]);
    const { data } = await call("list_resources");
    const found = data.resources.filter(({ name }: { name: string }) =>
      name.startsWith("community_"),
    );
    expect(found).toHaveLength(2);
    const [events, settings] = found;
    const person = events.fields.properties.people.items.properties;
    expect(person).toHaveProperty("name");
    expect(JSON.stringify(found)).not.toContain("agreed");
    expect(settings.kind).toBe("single");
    expect(settings.fields.properties).toHaveProperty("inviteTitle");
  });

  it("refreshes the site when the owner's event is changed by an agent", async () => {
    const { id } = await ownersEvent();
    await updateRow(
      db,
      "community-events",
      id,
      { isPublished: true },
      { writer: "owner" },
    );
    const { call } = await connectAs(db, ALL);
    await call("community_events_set_published", { id, published: false });
    expect(refreshed).toEqual(["community"]);
  });
});

describe("Community settings", () => {
  it("changes what is sent and keeps the rest, French included", async () => {
    const { call } = await connectAs(db, ["read", "write"]);
    await call("community_settings_update", {
      data: { intro: "Hello", translations: { fr: { intro: "Bonjour" } } },
    });
    const next = await call("community_settings_update", {
      data: { translations: { fr: { wallTitle: "Les gens" } } },
    });
    expect(next.data).toMatchObject({
      intro: "Hello",
      wallTitle: null,
      translations: { fr: { intro: "Bonjour", wallTitle: "Les gens" } },
    });
    expect(refreshed).toEqual(["community", "community"]);
    const reader = await connectAs(db, ["read"]);
    const names = (await reader.client.listTools()).tools.map((t) => t.name);
    expect(names).toContain("community_settings_get");
    expect(names).not.toContain("community_settings_update");
  });
});
