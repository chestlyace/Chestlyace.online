// What an event holds, for the admin's list (design.md §14.31). Pure.

export type Holding = {
  screens: readonly unknown[];
  videoUrl: string | null;
  story: string | null;
  people: readonly unknown[];
  certificate: { shown: boolean } | null;
  photoEventId: number | null;
};

const and = (parts: string[]) =>
  parts.length < 2
    ? parts.join("")
    : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** "15 photos and a story · 2 people · album linked", "Nothing added yet" */
export function holds(event: Holding): string {
  const inside = and([
    ...(event.screens.length > 0
      ? [count(event.screens.length, "photo", "photos")]
      : []),
    ...(event.videoUrl ? ["a video"] : []),
    ...(event.story ? ["a story"] : []),
    ...(event.certificate
      ? [event.certificate.shown ? "a certificate" : "a hidden certificate"]
      : []),
  ]);
  return [
    inside ? inside[0].toUpperCase() + inside.slice(1) : "Nothing added yet",
    ...(event.people.length > 0
      ? [count(event.people.length, "person", "people")]
      : []),
    ...(event.photoEventId ? ["album linked"] : []),
  ].join(" · ");
}
