import { parseFenceMeta } from "./meta";

// Parsers for the rich blocks of docs/blog-markdown.md §2. Each turns a block's
// text into plain data (or an error message, so the renderer can fall back to a
// code block). Pure: no React, no highlighting.

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };
const ok = <T>(data: T): Result<T> => ({ ok: true, data });
const fail = <T>(error: string): Result<T> => ({ ok: false, error });

const lines = (body: string) => body.replace(/\r\n?/g, "\n").split("\n");

/** Chunks separated by a line holding only `---`. */
const chunks = (body: string) =>
  body
    .replace(/\r\n?/g, "\n")
    .split(/^---[ \t]*$/m)
    .map((chunk) => chunk.replace(/^\n+|\n+$/g, ""))
    .filter((chunk) => chunk.trim() !== "");

// ---- steps ---------------------------------------------------------------------

export type Step = { title: string; icon: string | null; text: string };

export function parseSteps(body: string): Result<Step[]> {
  const steps: Step[] = [];
  for (const chunk of chunks(body)) {
    const rows = lines(chunk);
    const heading = rows.findIndex((row) => row.trim() !== "");
    const match = rows[heading]?.match(/^##\s+(.+?)\s*$/);
    if (!match) return fail("Each step starts with a line like “## Title”.");
    let icon: string | null = null;
    const rest = rows.slice(heading + 1);
    const iconAt = rest.findIndex((row) => /^icon:\s*\S+/i.test(row.trim()));
    if (
      iconAt !== -1 &&
      rest.slice(0, iconAt).every((row) => row.trim() === "")
    ) {
      icon = rest[iconAt].trim().replace(/^icon:\s*/i, "");
      rest.splice(iconAt, 1);
    }
    steps.push({ title: match[1], icon, text: rest.join("\n").trim() });
  }
  return steps.length > 0 ? ok(steps) : fail("There are no steps.");
}

// ---- compare -------------------------------------------------------------------

export type Compare = {
  title: string | null;
  /** The recommended column, counting from 0. */
  highlight: number | null;
  header: string[];
  rows: string[][];
};

function cells(row: string): string[] {
  const inner = row.trim().replace(/^\|/, "").replace(/\|$/, "");
  return inner
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

export function parseCompare(body: string): Result<Compare> {
  let title: string | null = null;
  let highlight: number | null = null;
  const table: string[][] = [];
  for (const row of lines(body)) {
    const text = row.trim();
    if (text === "") continue;
    const titled = text.match(/^title:\s*(.+)$/i);
    const marked = text.match(/^highlight:\s*(\d+)$/i);
    if (titled && table.length === 0) title = titled[1];
    else if (marked && table.length === 0) highlight = Number(marked[1]) - 1;
    else if (text.startsWith("|")) {
      if (/^\|?[\s:|-]+\|?$/.test(text) && text.includes("-")) continue;
      table.push(cells(text));
    } else
      return fail("A comparison is a title line and rows like “| a | b |”.");
  }
  if (table.length === 0) return fail("The comparison has no rows.");
  const [header, ...rows] = table;
  const width = Math.max(header.length, ...rows.map((row) => row.length));
  const pad = (row: string[]) => [
    ...row,
    ...Array(width - row.length).fill(""),
  ];
  if (highlight !== null && (highlight < 0 || highlight >= width))
    highlight = null;
  return ok({ title, highlight, header: pad(header), rows: rows.map(pad) });
}

// ---- file tree -----------------------------------------------------------------

export type TreeEntry = {
  name: string;
  depth: number;
  folder: boolean;
  note: string | null;
  highlight: boolean;
};

export function parseFileTree(body: string): Result<TreeEntry[]> {
  const rows = lines(body).filter((row) => row.trim() !== "");
  if (rows.length === 0) return fail("The file tree is empty.");
  const drawn = rows.some((row) => /[├└]──/.test(row));
  const entries: TreeEntry[] = [];
  for (const row of rows) {
    let depth: number;
    let rest: string;
    if (drawn) {
      const prefix = row.match(/^[\s│|]*(?:[├└]──\s*)?/)![0];
      depth = Math.round(prefix.replace(/[├└]──\s*/, "    ").length / 4);
      rest = row.slice(prefix.length);
    } else {
      const spaces = row.match(/^ */)![0].length;
      depth = Math.floor(spaces / 2);
      rest = row.slice(spaces);
    }
    let highlight = false;
    if (rest.startsWith("+ ")) {
      highlight = true;
      rest = rest.slice(2);
    }
    let note: string | null = null;
    const split = rest.match(/^(.*?)\s{2,}#\s?(.*)$/);
    if (split) {
      rest = split[1];
      note = split[2].trim() || null;
    }
    const name = rest.trim();
    if (name === "") return fail("A file tree line has no name.");
    entries.push({ name, depth, folder: name.endsWith("/"), note, highlight });
  }
  return ok(entries);
}

// ---- typewriter ----------------------------------------------------------------

export type TypewriterLine = { code: string; caption: string | null };
export type Typewriter = {
  lang: string;
  title: string | null;
  lines: TypewriterLine[];
};

export function parseTypewriter(
  body: string,
  meta: string | null,
): Result<Typewriter> {
  const { values } = parseFenceMeta(meta);
  const out: TypewriterLine[] = [];
  for (const row of lines(body.replace(/\n+$/, ""))) {
    const caption = row.match(/^(.*?)\s*\/\/ @\s?(.*)$/);
    out.push(
      caption
        ? {
            code: caption[1].replace(/\s+$/, ""),
            caption: caption[2].trim() || null,
          }
        : { code: row, caption: null },
    );
  }
  if (out.every((line) => line.code.trim() === ""))
    return fail("There is no code.");
  return ok({
    lang: values.lang ?? "text",
    title: values.title ?? null,
    lines: out,
  });
}

// ---- code group ----------------------------------------------------------------

export type CodeTab = { lang: string; file: string | null; code: string };

export function parseCodeGroup(body: string): Result<CodeTab[]> {
  const tabs: CodeTab[] = [];
  let current: { lang: string; file: string | null; rows: string[] } | null =
    null;
  for (const row of lines(body)) {
    const header = row.match(/^---\s+(\S+)(?:\s+(.+?))?\s*$/);
    if (header) {
      if (current)
        tabs.push({
          lang: current.lang,
          file: current.file,
          code: current.rows.join("\n").replace(/\n+$/, ""),
        });
      current = { lang: header[1], file: header[2] ?? null, rows: [] };
    } else if (current) current.rows.push(row);
    else if (row.trim() !== "")
      return fail("Each tab starts with “--- language file-name”.");
  }
  if (current)
    tabs.push({
      lang: current.lang,
      file: current.file,
      code: current.rows.join("\n").replace(/\n+$/, ""),
    });
  return tabs.length > 0 ? ok(tabs) : fail("There are no tabs.");
}

// ---- diff ----------------------------------------------------------------------

export type DiffLine = { type: "add" | "remove" | "same"; text: string };
export type Diff = { lang: string; title: string | null; lines: DiffLine[] };

export function parseDiff(body: string, meta: string | null): Result<Diff> {
  const { values } = parseFenceMeta(meta);
  const out: DiffLine[] = [];
  for (const row of lines(body.replace(/\n+$/, ""))) {
    if (row.startsWith("+"))
      out.push({ type: "add", text: row.slice(row[1] === " " ? 2 : 1) });
    else if (row.startsWith("-"))
      out.push({ type: "remove", text: row.slice(row[1] === " " ? 2 : 1) });
    else
      out.push({
        type: "same",
        text: row.startsWith("  ") ? row.slice(2) : row,
      });
  }
  if (out.length === 0) return fail("The diff is empty.");
  return ok({
    lang: values.lang ?? "text",
    title: values.title ?? null,
    lines: out,
  });
}

// ---- terminal ------------------------------------------------------------------

export type TerminalRow = {
  type: "command" | "output" | "comment";
  text: string;
};
export type Terminal = { title: string | null; rows: TerminalRow[] };

export function parseTerminal(
  body: string,
  meta: string | null,
): Result<Terminal> {
  const { values } = parseFenceMeta(meta);
  const rows: TerminalRow[] = lines(body.replace(/\n+$/, "")).map((row) => {
    if (row.startsWith("$ ")) return { type: "command", text: row.slice(2) };
    if (row === "$") return { type: "command", text: "" };
    if (row.startsWith("# ")) return { type: "comment", text: row.slice(2) };
    return { type: "output", text: row };
  });
  if (!rows.some((row) => row.type === "command"))
    return fail("A terminal needs at least one “$ command”.");
  return ok({ title: values.title ?? null, rows });
}

// ---- flow ----------------------------------------------------------------------

export const FLOW_STYLES = [
  "blue",
  "green",
  "orange",
  "purple",
  "teal",
  "red",
  "gray",
] as const;
export type FlowStyle = (typeof FLOW_STYLES)[number];

export type FlowNode = {
  id: string;
  label: string;
  icon: string | null;
  style: FlowStyle;
  desc: string | null;
  pos: { x: number; y: number } | null;
  group: boolean;
  dir: "h" | "v";
  parent: string | null;
};
export type FlowEdge = { from: string; to: string; label: string | null };
export type Flow = { nodes: FlowNode[]; edges: FlowEdge[] };

export function parseFlow(body: string): Result<Flow> {
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  for (const row of lines(body)) {
    const text = row.trim();
    if (text === "") continue;
    const node = text.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (node) {
      const [id, ...parts] = node[1].split("|").map((part) => part.trim());
      if (!/^[\w-]+$/.test(id)) return fail(`“${id}” is not a valid box id.`);
      const entry: FlowNode = {
        id,
        label: node[2].trim() || id,
        icon: null,
        style: "gray",
        desc: null,
        pos: null,
        group: false,
        dir: "h",
        parent: null,
      };
      for (const part of parts) {
        const [key, ...rest] = part.split(":");
        const value = rest.join(":").trim();
        if (key === "group") entry.group = true;
        else if (key === "icon") entry.icon = value || null;
        else if (key === "style") {
          if (!(FLOW_STYLES as readonly string[]).includes(value))
            return fail(
              `“${value}” is not a colour (use ${FLOW_STYLES.join(", ")}).`,
            );
          entry.style = value as FlowStyle;
        } else if (key === "desc") entry.desc = value || null;
        else if (key === "dir") entry.dir = value === "v" ? "v" : "h";
        else if (key === "parent") entry.parent = value || null;
        else if (key === "pos") {
          const [x, y] = value.split(",").map(Number);
          if (!Number.isFinite(x) || !Number.isFinite(y))
            return fail(`“pos:${value}” should be x,y.`);
          entry.pos = { x, y };
        }
      }
      if (nodes.some((other) => other.id === id))
        return fail(`The box id “${id}” is used twice.`);
      nodes.push(entry);
      continue;
    }
    const edge = text.match(/^([\w-]+)\s*-->\s*([\w-]+)(?:\s*:\s*(.*))?$/);
    if (edge) {
      edges.push({
        from: edge[1],
        to: edge[2],
        label: edge[3]?.trim() || null,
      });
      continue;
    }
    return fail(`I couldn't read this line: “${text.slice(0, 60)}”.`);
  }
  if (nodes.length === 0) return fail("The diagram has no boxes.");
  const ids = new Set(nodes.map((node) => node.id));
  for (const edge of edges)
    for (const id of [edge.from, edge.to])
      if (!ids.has(id))
        return fail(`An arrow points at “${id}”, which isn't a box.`);
  for (const node of nodes)
    if (
      node.parent &&
      !nodes.some((other) => other.id === node.parent && other.group)
    )
      return fail(
        `The box “${node.id}” says it is inside “${node.parent}”, which isn't a group.`,
      );
  return ok({ nodes, edges });
}

// ---- quiz ----------------------------------------------------------------------

export type QuizQuestion = {
  question: string;
  options: { text: string; correct: boolean }[];
  explanation: string | null;
};

export function parseQuiz(body: string): Result<QuizQuestion[]> {
  const questions: QuizQuestion[] = [];
  for (const chunk of chunks(body)) {
    let question = "";
    const options: QuizQuestion["options"] = [];
    let explanation: string | null = null;
    let target: "question" | "explanation" | null = null;
    for (const row of lines(chunk)) {
      const text = row.trim();
      if (/^Q:/i.test(text)) {
        question = text.replace(/^Q:\s*/i, "");
        target = "question";
      } else if (/^\*\)/.test(text)) {
        options.push({ text: text.slice(2).trim(), correct: true });
        target = null;
      } else if (/^\)/.test(text)) {
        options.push({ text: text.slice(1).trim(), correct: false });
        target = null;
      } else if (/^E:/i.test(text)) {
        explanation = text.replace(/^E:\s*/i, "");
        target = "explanation";
      } else if (text !== "" && target === "question") question += ` ${text}`;
      else if (text !== "" && target === "explanation")
        explanation += ` ${text}`;
    }
    if (!question) return fail("A quiz question starts with “Q:”.");
    if (options.length < 2)
      return fail(`“${question.slice(0, 40)}” needs at least two options.`);
    if (options.filter((option) => option.correct).length !== 1)
      return fail(
        `“${question.slice(0, 40)}” needs exactly one right answer, marked “*)”.`,
      );
    questions.push({ question, options, explanation });
  }
  return questions.length > 0 ? ok(questions) : fail("There are no questions.");
}

// ---- calculator -----------------------------------------------------------------

// A cost calculator (docs/blog-markdown.md §2): one server priced two ways, by its
// parts (EC2) and as a bundle (Lightsail). The post holds the prices, so a price
// change is an edit to the post. The sums are in ./calculator.

export type CalculatorPlan = "none" | "year1" | "year3";

export type CalculatorSize = {
  /** What the reader picks: "2 GB". */
  label: string;
  /** The parts service's own name for it: "t3.small". */
  type: string;
  /** Prices an hour: on demand, and with a commitment (null: not offered). */
  hourly: number;
  year1: number | null;
  year3: number | null;
  /** The bundle's price a month, and the disk and transfer (GB) in it. */
  bundle: number;
  disk: number;
  transfer: number;
};

export type CalculatorExample = {
  label: string;
  /** The size's place in `sizes`. */
  size: number;
  hours: number;
  out: number;
  in: number;
  disk: number;
  plan: CalculatorPlan;
};

export type Calculator = {
  title: string | null;
  /** The names of the two services. */
  parts: string;
  bundle: string;
  /** The parts service: an address an hour, a GB of disk a month, a GB out. */
  address: number;
  diskRate: number;
  transferRate: number;
  /** GB out a month before the parts service charges. */
  freeTransfer: number;
  /** The bundle: a GB of disk or of transfer beyond what is included. */
  bundleDiskRate: number;
  bundleTransferRate: number;
  /** What a size is: the first heading of the table, like "Memory". */
  sizeName: string;
  sizes: CalculatorSize[];
  /** Buttons that fill the calculator in; it opens on the first. */
  examples: CalculatorExample[];
  note: string | null;
};

export const CALCULATOR_RATES = [
  ["address", "address"],
  ["disk", "diskRate"],
  ["transfer", "transferRate"],
  ["free-transfer", "freeTransfer"],
  ["bundle-disk", "bundleDiskRate"],
  ["bundle-transfer", "bundleTransferRate"],
] as const;

export const CALCULATOR_PLANS: readonly CalculatorPlan[] = [
  "none",
  "year1",
  "year3",
];

/** The hours in a month, as cloud prices count them. */
export const MONTH_HOURS = 730;

const amount = (text: string | undefined): number | null =>
  text !== undefined && /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;

export function parseCalculator(body: string): Result<Calculator> {
  const values = new Map<string, string>();
  const examples: string[][] = [];
  const table: string[][] = [];
  const names = [
    "title",
    "parts",
    "bundle",
    "note",
    ...CALCULATOR_RATES.map(([name]) => name),
  ] as string[];
  for (const row of lines(body)) {
    const text = row.trim();
    if (text === "") continue;
    if (text.startsWith("|")) {
      if (/^\|?[\s:|-]+\|?$/.test(text) && text.includes("-")) continue;
      table.push(cells(text));
      continue;
    }
    const setting = text.match(/^([a-z-]+):\s*(.*)$/i);
    const name = setting?.[1].toLowerCase() ?? "";
    if (setting && name === "example") examples.push(cells(setting[2]));
    else if (setting && names.includes(name)) values.set(name, setting[2]);
    else return fail(`I couldn't read this line: “${text.slice(0, 60)}”.`);
  }

  const parts = values.get("parts");
  const bundle = values.get("bundle");
  if (!parts || !bundle)
    return fail("A calculator names its two services, “parts:” and “bundle:”.");
  const rates = {} as Record<(typeof CALCULATOR_RATES)[number][1], number>;
  for (const [name, key] of CALCULATOR_RATES) {
    const value = amount(values.get(name));
    if (value === null) return fail(`“${name}:” needs a number, like 0.08.`);
    rates[key] = value;
  }

  // The first row is the headings; the columns are read by their place.
  const sizes: CalculatorSize[] = [];
  for (const row of table.slice(1)) {
    const [label = "", type = "", ...rest] = row;
    const [hourly, year1, year3, price, disk, transfer] = rest.map(amount);
    if (
      !label ||
      row.length !== 8 ||
      hourly == null ||
      price == null ||
      disk == null ||
      transfer == null ||
      (rest[1] !== "" && year1 === null) ||
      (rest[2] !== "" && year3 === null)
    )
      return fail(
        `The size “${label || "?"}” needs a name, a type and its six numbers (the two commitment prices may be empty).`,
      );
    if (sizes.some((size) => size.label === label))
      return fail(`The size “${label}” is there twice.`);
    sizes.push({
      label,
      type,
      hourly,
      year1,
      year3,
      bundle: price,
      disk,
      transfer,
    });
  }
  if (sizes.length === 0) return fail("The calculator has no sizes.");

  const read: CalculatorExample[] = [];
  for (const row of examples) {
    const [label = "", name, ...rest] = row;
    const size = sizes.findIndex((entry) => entry.label === name);
    const [hours, out, into, disk] = rest.slice(0, 4).map(amount);
    const plan = rest[4] as CalculatorPlan;
    const rate =
      size === -1 || plan === "none" ? 0 : sizes[size][plan as "year1"];
    if (
      !label ||
      row.length !== 7 ||
      hours == null ||
      hours > MONTH_HOURS ||
      out == null ||
      into == null ||
      disk == null ||
      !CALCULATOR_PLANS.includes(plan)
    )
      return fail(
        `The example “${label || "?"}” is a name, a size, hours (up to ${MONTH_HOURS}), GB out, GB in, GB of disk, and none, year1 or year3.`,
      );
    if (size === -1)
      return fail(`The example “${label}” names a size that isn't listed.`);
    if (rate === null)
      return fail(`The example “${label}” uses a commitment without a price.`);
    read.push({ label, size, hours, out, in: into, disk, plan });
  }
  if (read.length === 0)
    return fail("A calculator needs one example: it opens on the first.");

  return ok({
    title: values.get("title") || null,
    parts,
    bundle,
    ...rates,
    sizeName: table[0][0] || "Size",
    sizes,
    examples: read,
    note: values.get("note") || null,
  });
}

// ---- race -----------------------------------------------------------------------

// One gallery loaded twice on the same made-up network (docs/blog-markdown.md §2): the
// plain way, and with four habits the reader switches off one at a time. The post holds
// the measured sizes. The sums are in ./race.

/** One photo's weight in KB, by what was done to it. */
export type RaceSizes = {
  stored: number;
  /** Cut to the width of the screen. */
  cut: number;
  /** In the browser's newest format, not cut. */
  format: number;
  both: number;
};

export type RacePhoto = {
  alt: string;
  url: string;
  /** Pixels of the stored picture. */
  width: number;
  height: number;
  sizes: RaceSizes;
};

export type Race = {
  title: string | null;
  /** How many photos the gallery has. */
  total: number;
  /** The ones on the screen, in order. */
  photos: RacePhoto[];
  /** What each photo below the screen weighs. */
  rest: RaceSizes;
  note: string | null;
};

/** The most photos a race's gallery can have: each one is a square on the page. */
export const RACE_MAX = 200;

const raceSizes = (row: readonly string[]): RaceSizes | null => {
  const [stored, cut, format, both] = row.map(amount);
  return row.length === 4 && stored && cut && format && both
    ? { stored, cut, format, both }
    : null;
};

export function parseRace(body: string): Result<Race> {
  const values = new Map<string, string>();
  const table: string[][] = [];
  for (const row of lines(body)) {
    const text = row.trim();
    if (text === "") continue;
    if (text.startsWith("|")) {
      if (/^\|?[\s:|-]+\|?$/.test(text) && text.includes("-")) continue;
      table.push(cells(text));
      continue;
    }
    const setting = text.match(/^(title|gallery|rest|note):\s*(.*)$/i);
    if (!setting)
      return fail(`I couldn't read this line: “${text.slice(0, 60)}”.`);
    values.set(setting[1].toLowerCase(), setting[2]);
  }

  const rest = raceSizes(
    (values.get("rest") ?? "").split(",").map((size) => size.trim()),
  );
  if (!rest)
    return fail("“rest:” needs four sizes in KB, like 314, 150, 130, 92.");

  // The first row is the headings; the columns are read by their place.
  const photos: RacePhoto[] = [];
  for (const row of table.slice(1)) {
    const [alt = "", url = "", pixels = "", ...weights] = row;
    const size = pixels.match(/^([1-9]\d*)\s*[x×]\s*([1-9]\d*)$/i);
    const sizes = raceSizes(weights);
    if (!alt || !/^https:\/\/\S+$/.test(url) || !size || !sizes)
      return fail(
        `The photo “${alt || "?"}” needs a description, an https address, its pixels, like 2048x1365, and four sizes in KB.`,
      );
    photos.push({
      alt,
      url,
      width: Number(size[1]),
      height: Number(size[2]),
      sizes,
    });
  }
  if (photos.length === 0) return fail("A race needs at least one photo.");

  const total = Number(values.get("gallery") || NaN);
  if (!Number.isInteger(total) || total < photos.length || total > RACE_MAX)
    return fail(
      `“gallery:” is how many photos the gallery has: at least the ones listed, at most ${RACE_MAX}.`,
    );

  return ok({
    title: values.get("title") || null,
    total,
    photos,
    rest,
    note: values.get("note") || null,
  });
}

// ---- session -------------------------------------------------------------------

// An agent session (docs/blog-markdown.md §2): the body is empty and the session
// itself is in `agent_sessions`; the fence only names it and the turns shown.
export type Session = {
  id: string;
  /** The first and last turn shown (1-based); null means from the start / to the end. */
  from: number | null;
  to: number | null;
  title: string | null;
};

export function parseSessionBlock(meta: string | null): Result<Session> {
  const { values } = parseFenceMeta(meta);
  if (!/^[0-9a-f]{6,16}$/.test(values.id ?? ""))
    return fail("A session needs the id of an uploaded session.");
  const turn = (name: "from" | "to"): number | null | "bad" => {
    const value = values[name];
    if (value === undefined) return null;
    return /^[1-9]\d{0,3}$/.test(value) ? Number(value) : "bad";
  };
  const from = turn("from");
  const to = turn("to");
  if (from === "bad" || to === "bad")
    return fail("The first and last turn are numbers from 1.");
  if (from !== null && to !== null && from > to)
    return fail("The first turn can't come after the last one.");
  return ok({ id: values.id, from, to, title: values.title ?? null });
}

// ---- dispatch ------------------------------------------------------------------

export const BLOCK_NAMES = [
  "steps",
  "compare",
  "filetree",
  "typewriter",
  "codegroup",
  "diff",
  "terminal",
  "flow",
  "quiz",
  "calculator",
  "race",
  "session",
] as const;
export type BlockName = (typeof BLOCK_NAMES)[number];

export const isBlockName = (
  name: string | null | undefined,
): name is BlockName =>
  !!name && (BLOCK_NAMES as readonly string[]).includes(name);

export function parseBlock(
  name: BlockName,
  body: string,
  meta: string | null,
): Result<unknown> {
  switch (name) {
    case "steps":
      return parseSteps(body);
    case "compare":
      return parseCompare(body);
    case "filetree":
      return parseFileTree(body);
    case "typewriter":
      return parseTypewriter(body, meta);
    case "codegroup":
      return parseCodeGroup(body);
    case "diff":
      return parseDiff(body, meta);
    case "terminal":
      return parseTerminal(body, meta);
    case "flow":
      return parseFlow(body);
    case "quiz":
      return parseQuiz(body);
    case "calculator":
      return parseCalculator(body);
    case "race":
      return parseRace(body);
    case "session":
      return parseSessionBlock(meta);
  }
}
