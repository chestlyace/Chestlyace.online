import { createHmac, randomBytes } from "node:crypto";

// What stops spam without knowing who writes (docs/content-schema.md §5c). A sender's
// internet address is scrambled with a key that exists only in this process, and what is
// remembered about it is dropped after a day. None of it is written to the database, a
// log or a backup, so restarting the server forgets everyone, blocks included.
//
// On mobile data many people share one address, so the limit is generous and a block can
// catch someone else too: the admin says so.

export const SENDER_LIMIT = 20;
export const TOTAL_LIMIT = 200;
const HOUR = 60 * 60 * 1000;
export const KEEP_MS = 24 * HOUR;

export class Senders {
  private readonly key = randomBytes(32);
  private readonly sent = new Map<string, number[]>();
  private readonly messages = new Map<number, { sender: string; at: number }>();
  private readonly blocked = new Map<string, number>();

  scramble(ip: string): string {
    return createHmac("sha256", this.key).update(ip).digest("base64url");
  }

  /** Whether this sender may send now; if so, it counts. */
  allow(sender: string, now = Date.now()): boolean {
    this.forget(now);
    if (this.blocked.has(sender)) return false;
    const recent = (times: number[]) =>
      times.filter((time) => now - time < HOUR);
    const own = this.sent.get(sender) ?? [];
    const all = [...this.sent.values()].flat();
    if (recent(own).length >= SENDER_LIMIT) return false;
    if (recent(all).length >= TOTAL_LIMIT) return false;
    this.sent.set(sender, [...recent(own), now]);
    return true;
  }

  /** Which sender a saved message came from, so that it can be blocked. */
  remember(messageId: number, sender: string, now = Date.now()) {
    this.messages.set(messageId, { sender, at: now });
  }

  canBlock(messageId: number, now = Date.now()): boolean {
    this.forget(now);
    return this.messages.has(messageId);
  }

  /** Turns the message's sender away for a day. False when it is already forgotten. */
  block(messageId: number, now = Date.now()): boolean {
    this.forget(now);
    const known = this.messages.get(messageId);
    if (!known) return false;
    // Counted from when they wrote, so that nothing outlives its day.
    this.blocked.set(known.sender, known.at);
    return true;
  }

  forget(now = Date.now()) {
    const old = (at: number) => now - at >= KEEP_MS;
    for (const [sender, times] of this.sent) {
      const kept = times.filter((time) => now - time < HOUR);
      if (kept.length) this.sent.set(sender, kept);
      else this.sent.delete(sender);
    }
    for (const [id, { at }] of this.messages)
      if (old(at)) this.messages.delete(id);
    for (const [sender, at] of this.blocked)
      if (old(at)) this.blocked.delete(sender);
  }

  /** How much is remembered, for the tests. */
  get size() {
    return this.sent.size + this.messages.size + this.blocked.size;
  }
}

// One per process: the public route and the admin's are separate bundles, so the module
// alone would give each its own.
const holder = globalThis as unknown as { chestlyaceSenders?: Senders };

export function getSenders(): Senders {
  if (!holder.chestlyaceSenders) {
    const senders = new Senders();
    holder.chestlyaceSenders = senders;
    // A quiet day must forget too, not only the next message.
    setInterval(() => senders.forget(), 10 * 60 * 1000).unref();
  }
  return holder.chestlyaceSenders;
}
