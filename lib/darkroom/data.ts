import { and, desc, eq, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { Database } from "@/lib/db";
import { DARKROOM_LIMITS } from "./limits";
import { isPhotoUrl } from "./photo";
import { cleanText, heldReason, isCode, newCode } from "./rules";

// Darkroom's reads and writes, apart from HTTP (docs/content-schema.md §5c).
const { darkroomMessages: messages, darkroomSettings: settings } = schema;

const iso = (column: typeof messages.createdAt) =>
  sql<string>`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;

// ---- the public page ---------------------------------------------------------------

/** An answer as visitors see it. Nothing else about a message ever leaves the admin. */
export type Print = {
  code: string;
  text: string;
  answer: string;
  photoUrl: string | null;
};

export type DarkroomPage = {
  isOpen: boolean;
  line: string | null;
  lineFr: string | null;
  prints: Print[];
};

const PRINTS_SHOWN = 60;

export async function getDarkroomPage(db: Database): Promise<DarkroomPage> {
  const [{ isOpen, line, lineFr }, prints] = await Promise.all([
    getSettings(db),
    db
      .select({
        code: messages.code,
        text: messages.body,
        answer: messages.answer,
        photoUrl: messages.photoUrl,
      })
      .from(messages)
      .where(and(eq(messages.status, "answered"), eq(messages.isPublic, true)))
      .orderBy(desc(messages.answeredAt), desc(messages.id))
      .limit(PRINTS_SHOWN),
  ]);
  return { isOpen, line, lineFr, prints: prints.map(asPrint) };
}

const asPrint = (row: Omit<Print, "answer"> & { answer: string | null }) => ({
  ...row,
  answer: row.answer ?? "",
});

/** One answer that is on the page, or null. */
export async function getPrint(
  db: Database,
  code: string,
): Promise<Print | null> {
  if (!isCode(code)) return null;
  const [row] = await db
    .select({
      code: messages.code,
      text: messages.body,
      answer: messages.answer,
      photoUrl: messages.photoUrl,
    })
    .from(messages)
    .where(
      and(
        eq(messages.code, code),
        eq(messages.status, "answered"),
        eq(messages.isPublic, true),
      ),
    );
  return row ? asPrint(row) : null;
}

/** Keeps a message that passed `readMessage`. Its id, for blocking its sender. */
export async function receiveMessage(
  db: Database,
  text: string,
): Promise<number> {
  const { heldWords } = await getSettings(db);
  const held = heldReason(text, heldWords);
  const [row] = await db
    .insert(messages)
    .values({
      code: newCode(),
      body: text,
      status: held ? "held" : "new",
      heldReason: held,
    })
    .returning({ id: messages.id });
  return row.id;
}

// ---- the admin ---------------------------------------------------------------------

export const FOLDERS = ["new", "answered", "held", "hidden"] as const;
export type Folder = (typeof FOLDERS)[number];

export type AdminMessage = {
  id: number;
  code: string;
  text: string;
  status: Folder;
  heldReason: "link" | "word" | null;
  answer: string | null;
  photoUrl: string | null;
  isPublic: boolean;
  createdAt: string;
};

const MESSAGES_SHOWN = 500;

const adminColumns = {
  id: messages.id,
  code: messages.code,
  text: messages.body,
  status: messages.status,
  heldReason: messages.heldReason,
  answer: messages.answer,
  photoUrl: messages.photoUrl,
  isPublic: messages.isPublic,
  createdAt: iso(messages.createdAt),
};

export async function listMessages(db: Database): Promise<AdminMessage[]> {
  const rows = await db
    .select(adminColumns)
    .from(messages)
    .orderBy(desc(messages.id))
    .limit(MESSAGES_SHOWN);
  return rows as AdminMessage[];
}

export async function getMessage(
  db: Database,
  id: number,
): Promise<AdminMessage | null> {
  const [row] = await db
    .select(adminColumns)
    .from(messages)
    .where(eq(messages.id, id));
  return (row as AdminMessage | undefined) ?? null;
}

/** The photo of the latest answer, to start the next one from. */
export async function lastPhoto(db: Database): Promise<string | null> {
  const [row] = await db
    .select({ photoUrl: messages.photoUrl })
    .from(messages)
    .where(sql`${messages.photoUrl} IS NOT NULL`)
    .orderBy(desc(messages.answeredAt), desc(messages.id))
    .limit(1);
  return row?.photoUrl ?? null;
}

export type Change =
  | { do: "answer"; answer: string; photoUrl: string | null; isPublic: boolean }
  | { do: "public"; isPublic: boolean }
  | { do: "hide" }
  | { do: "restore" };

/** What the admin sent, or null when it isn't a change. */
export function readChange(input: unknown): Change | null {
  if (typeof input !== "object" || input === null) return null;
  const body = input as Record<string, unknown>;
  switch (body.do) {
    case "hide":
    case "restore":
      return { do: body.do };
    case "public":
      return typeof body.isPublic === "boolean"
        ? { do: "public", isPublic: body.isPublic }
        : null;
    case "answer": {
      if (typeof body.answer !== "string") return null;
      if (typeof body.isPublic !== "boolean") return null;
      const answer = cleanText(body.answer);
      if (!answer || answer.length > DARKROOM_LIMITS.answer) return null;
      const photoUrl = body.photoUrl ?? null;
      if (
        photoUrl !== null &&
        !(typeof photoUrl === "string" && isPhotoUrl(photoUrl))
      )
        return null;
      return { do: "answer", answer, photoUrl, isPublic: body.isPublic };
    }
    default:
      return null;
  }
}

/** The message after the change, or null when there is none it applies to. */
export async function changeMessage(
  db: Database,
  id: number,
  change: Change,
): Promise<AdminMessage | null> {
  const values =
    change.do === "answer"
      ? {
          answer: change.answer,
          photoUrl: change.photoUrl,
          isPublic: change.isPublic,
          status: "answered",
          heldReason: null,
          // An edited answer keeps its place on the line.
          answeredAt: sql`coalesce(${messages.answeredAt}, now())`,
        }
      : change.do === "public"
        ? { isPublic: change.isPublic }
        : change.do === "hide"
          ? { status: "hidden", isPublic: false }
          : {
              // Back where it was: with its answer, or with the new ones. Never back on
              // the page by itself.
              status: sql`CASE WHEN ${messages.answer} IS NULL THEN 'new' ELSE 'answered' END`,
              heldReason: null,
              isPublic: false,
            };
  const rows = await db
    .update(messages)
    .set(values)
    .where(
      and(
        eq(messages.id, id),
        change.do === "public" ? eq(messages.status, "answered") : undefined,
      ),
    )
    .returning({ id: messages.id });
  return rows.length ? getMessage(db, id) : null;
}

export async function deleteMessage(
  db: Database,
  id: number,
): Promise<boolean> {
  const rows = await db
    .delete(messages)
    .where(eq(messages.id, id))
    .returning({ id: messages.id });
  return rows.length > 0;
}

// ---- settings ----------------------------------------------------------------------

export type DarkroomSettings = {
  isOpen: boolean;
  line: string | null;
  lineFr: string | null;
  heldWords: string[];
};

export async function getSettings(db: Database): Promise<DarkroomSettings> {
  const [row] = await db
    .select({
      isOpen: settings.isOpen,
      line: settings.line,
      lineFr: settings.lineFr,
      heldWords: settings.heldWords,
    })
    .from(settings);
  return row ?? { isOpen: true, line: null, lineFr: null, heldWords: [] };
}

/** The settings that were sent and are right, or null when one of them is wrong. */
export function readSettings(input: unknown): Partial<DarkroomSettings> | null {
  if (typeof input !== "object" || input === null) return null;
  const body = input as Record<string, unknown>;
  const out: Partial<DarkroomSettings> = {};
  if ("isOpen" in body) {
    if (typeof body.isOpen !== "boolean") return null;
    out.isOpen = body.isOpen;
  }
  for (const name of ["line", "lineFr"] as const) {
    if (!(name in body)) continue;
    const value = body[name] ?? "";
    if (typeof value !== "string") return null;
    const line = cleanText(value).replace(/\s+/g, " ");
    if (line.length > DARKROOM_LIMITS.line) return null;
    out[name] = line || null;
  }
  if ("heldWords" in body) {
    if (!Array.isArray(body.heldWords)) return null;
    const words = new Set<string>();
    for (const value of body.heldWords) {
      if (typeof value !== "string") return null;
      const word = cleanText(value).replace(/\s+/g, " ").toLowerCase();
      if (word.length > DARKROOM_LIMITS.heldWord) return null;
      if (word) words.add(word);
    }
    if (words.size > DARKROOM_LIMITS.heldWords) return null;
    out.heldWords = [...words];
  }
  return Object.keys(out).length ? out : null;
}

export async function updateSettings(
  db: Database,
  change: Partial<DarkroomSettings>,
): Promise<DarkroomSettings> {
  await db
    .insert(settings)
    .values({ id: 1, ...change })
    .onConflictDoUpdate({ target: settings.id, set: change });
  return getSettings(db);
}
