import { describe, expect, it } from "vitest";
import { KEEP_MS, SENDER_LIMIT, Senders, TOTAL_LIMIT } from "./senders";

const HOUR = 60 * 60 * 1000;

describe("what is remembered about senders", () => {
  it("never holds an address, and scrambles it differently each time", () => {
    const [a, b] = [new Senders(), new Senders()];
    const ip = "203.0.113.7";
    expect(a.scramble(ip)).toBe(a.scramble(ip));
    expect(a.scramble(ip)).not.toBe(b.scramble(ip));
    expect(a.scramble(ip)).not.toContain(ip);
  });

  it("limits one connection, then everyone together, by the hour", () => {
    const senders = new Senders();
    for (let i = 0; i < SENDER_LIMIT; i++)
      expect(senders.allow("one", i)).toBe(true);
    expect(senders.allow("one", 100)).toBe(false);
    expect(senders.allow("two", 100)).toBe(true);
    expect(senders.allow("one", HOUR + 100)).toBe(true);

    const busy = new Senders();
    for (let i = 0; i < TOTAL_LIMIT; i++)
      expect(busy.allow(`s${i}`, 0)).toBe(true);
    expect(busy.allow("late", 1)).toBe(false);
    expect(busy.allow("late", HOUR)).toBe(true);
  });

  it("blocks a message's sender until a day after they wrote", () => {
    const senders = new Senders();
    senders.remember(7, "one", 0);
    expect(senders.canBlock(7, HOUR)).toBe(true);
    expect(senders.block(7, 5 * HOUR)).toBe(true);
    expect(senders.allow("one", 6 * HOUR)).toBe(false);
    expect(senders.allow("two", 6 * HOUR)).toBe(true);
    expect(senders.allow("one", KEEP_MS)).toBe(true);
  });

  it("forgets everything after a day", () => {
    const senders = new Senders();
    senders.allow("one", 0);
    senders.remember(7, "one", 0);
    senders.block(7, 0);
    senders.forget(KEEP_MS);
    expect(senders.size).toBe(0);
    expect(senders.block(7, KEEP_MS)).toBe(false);
  });
});
