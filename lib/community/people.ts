import { randomUUID } from "node:crypto";
import type { CommunityPerson, CommunityPicture } from "@/db/schema";

// Who may say that a person agreed to be shown (docs/content-schema.md §5a, rule 4):
// the owner, in the admin, and nobody else. Server only.

/** Who is writing. Anything that is not the owner's own admin is an agent. */
export type Writer = "owner" | "agent";

export type PersonInput = Omit<CommunityPerson, "id"> & { id?: string };

export const AGREED_IS_THE_OWNERS =
  "Only the owner can say a person agreed, in the admin.";

const samePicture = (a?: CommunityPicture, b?: CommunityPicture) =>
  a?.url === b?.url && a?.alt === b?.alt && a?.altFr === b?.altFr;

const samePerson = (a: PersonInput, b: PersonInput) =>
  (["name", "who", "whoFr", "how", "howFr", "link"] as const).every(
    (field) => a[field] === b[field],
  ) && samePicture(a.photo, b.photo);

/** Whether a body tries to say that someone agreed, whatever it says. */
export function mentionsAgreed(input: unknown): boolean {
  const people = (input as { people?: unknown } | null)?.people;
  return (
    Array.isArray(people) &&
    people.some(
      (person) =>
        typeof person === "object" && person !== null && "agreed" in person,
    )
  );
}

/**
 * The people as they will be stored. Each keeps its id when it is one of the event's own,
 * else gets a new one. From an agent, `agreed` is never read: a person left as they were
 * keeps their answer, and one who is new or changed has not agreed.
 */
export function settlePeople(
  next: readonly PersonInput[],
  current: readonly CommunityPerson[],
  writer: Writer,
): CommunityPerson[] {
  const known = new Map(current.map((person) => [person.id, person]));
  return next.map((person) => {
    const before = person.id ? known.get(person.id) : undefined;
    // One id, one person: a copy of it is someone new.
    if (before) known.delete(before.id);
    return {
      ...person,
      id: before?.id ?? randomUUID(),
      agreed:
        writer === "owner"
          ? person.agreed === true
          : before?.agreed === true && samePerson(before, person),
    };
  });
}
