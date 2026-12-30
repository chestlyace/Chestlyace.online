import { describe, expect, it, vi } from "vitest";
import { cardVersion, type CardData } from "./card";
import { publishedCard } from "./published";

const now: CardData = {
  kind: "post",
  template: "field",
  lang: "en",
  title: "New title",
  tags: [],
  host: "blog.chestlyace.me",
  path: "/a-post",
};
const before: CardData = { ...now, title: "Old title" };
const card = (version: string, ...found: (CardData | null)[]) =>
  publishedCard(
    "post",
    "a-post",
    "en",
    version,
    found.map((data) => async () => data),
  );

describe("publishedCard", () => {
  it("answers the current fingerprint from the cached read alone", async () => {
    const database = vi.fn();
    const found = await publishedCard(
      "post",
      "a-post",
      "en",
      cardVersion(now),
      [async () => now, database],
    );
    expect(found).toBe(now);
    expect(database).not.toHaveBeenCalled();
  });

  it("asks the database when the cached read is older than the page", async () => {
    expect(await card(cardVersion(now), before, now)).toBe(now);
  });

  it("answers nothing for another fingerprint or an unknown post", async () => {
    expect(await card("000000000000", now, now)).toBeNull();
    expect(await card(cardVersion(now), null, null)).toBeNull();
  });
});
