import type { Code, Root } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import {
  isBlockName,
  parseBlock,
  type BlockName,
  type Calculator,
  type Compare,
  type Flow,
  type QuizQuestion,
  type Race,
  type Session,
  type Step,
  type Terminal,
  type TreeEntry,
  type Typewriter,
} from "@/lib/blog/blocks";
import { findProblems } from "@/lib/blog/markdown";
import { parseFenceMeta } from "@/lib/blog/meta";

// The checks a translated post must pass before it reaches the editor
// (docs/i18n.md §14.5): its blocks still read, and it has the structure of the
// English text: the same blocks in the same order with the same attribute names,
// the code unchanged, the same link and image addresses. Pure.

type Node = { type: string; children?: Node[]; url?: string };

type Shape = {
  /** Every fenced block, in order. */
  blocks: Code[];
  /** The addresses of the links and of the images, sorted (word order may move them). */
  links: string[];
  images: string[];
};

function shapeOf(markdown: string): Shape {
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .parse(markdown) as Root;
  const shape: Shape = { blocks: [], links: [], images: [] };
  const visit = (node: Node) => {
    if (node.type === "code") shape.blocks.push(node as unknown as Code);
    if (node.type === "link" && node.url) shape.links.push(node.url);
    if (node.type === "image" && node.url) shape.images.push(node.url);
    for (const child of node.children ?? []) visit(child);
  };
  visit(tree as Node);
  shape.links.sort();
  shape.images.sort();
  return shape;
}

const attributeNames = (meta: string | null | undefined) => {
  const { values, flags } = parseFenceMeta(meta);
  return [...Object.keys(values), ...flags].sort().join(" ");
};

/**
 * What must not change in a custom block when its words are translated, as text to
 * compare; null when the block cannot be read (then only its name is compared).
 */
function fixedPart(
  name: BlockName | "callout",
  body: string,
  meta: string | null,
): string | null {
  const { values } = parseFenceMeta(meta);
  if (name === "callout") return JSON.stringify({ type: values.type ?? "" });
  // Pure code: nothing in it is translated.
  if (name === "codegroup" || name === "diff")
    return JSON.stringify({ meta: meta ?? "", body });

  const parsed = parseBlock(name, body, meta);
  if (!parsed.ok) return null;
  switch (name) {
    case "steps":
      return JSON.stringify((parsed.data as Step[]).map((step) => step.icon));
    case "compare": {
      const table = parsed.data as Compare;
      return JSON.stringify({
        titled: table.title !== null,
        highlight: table.highlight,
        columns: table.header.length,
        rows: table.rows.map((row) => row.length),
      });
    }
    case "filetree":
      return JSON.stringify(
        (parsed.data as TreeEntry[]).map((entry) => [
          entry.name,
          entry.depth,
          entry.highlight,
        ]),
      );
    case "typewriter": {
      const typed = parsed.data as Typewriter;
      return JSON.stringify({
        lang: typed.lang,
        title: typed.title,
        code: typed.lines.map((line) => line.code),
      });
    }
    case "terminal":
      // Commands and their output stay; a comment line is translated.
      return JSON.stringify(
        (parsed.data as Terminal).rows.map((row) =>
          row.type === "comment" ? [row.type] : [row.type, row.text],
        ),
      );
    case "flow": {
      const flow = parsed.data as Flow;
      return JSON.stringify({
        nodes: flow.nodes.map((node) => [
          node.id,
          node.icon,
          node.style,
          node.pos,
          node.group,
          node.dir,
          node.parent,
          node.desc !== null,
        ]),
        edges: flow.edges.map((edge) => [
          edge.from,
          edge.to,
          edge.label !== null,
        ]),
      });
    }
    case "quiz":
      return JSON.stringify(
        // The options and which one is right, and whether an explanation follows.
        (parsed.data as QuizQuestion[]).map((question) => [
          question.options.map((option) => option.correct),
          question.explanation !== null,
        ]),
      );
    case "calculator": {
      // The prices, the services' names and how the examples start.
      const { title, note, sizes, examples, ...fixed } =
        parsed.data as Calculator;
      return JSON.stringify({
        ...fixed,
        sizeName: null,
        titled: title !== null,
        noted: note !== null,
        sizes: sizes.map((size) => ({ ...size, label: null })),
        examples: examples.map((example) => ({ ...example, label: null })),
      });
    }
    case "race": {
      // The addresses, the pixels and every size.
      const { title, note, photos, ...fixed } = parsed.data as Race;
      return JSON.stringify({
        ...fixed,
        titled: title !== null,
        noted: note !== null,
        photos: photos.map((photo) => ({ ...photo, alt: null })),
      });
    }
    case "session": {
      const session = parsed.data as Session;
      return JSON.stringify([session.id, session.from, session.to]);
    }
  }
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * What is wrong with a post's French text, as sentences the model can act on. Empty
 * when the translation can be used.
 */
export function translationProblems(english: string, french: string): string[] {
  const problems: string[] = [];

  // 1. The block rules of saving: every block still reads.
  for (const problem of findProblems(french))
    if (
      problem.level === "error" &&
      // An image the English already left without alt text is not the translation's fault.
      !findProblems(english).some((item) => item.message === problem.message)
    )
      problems.push(problem.message);

  // 2. The same structure as the English.
  const from = shapeOf(english);
  const to = shapeOf(french);
  const names = (shape: Shape) =>
    shape.blocks.map((block) => block.lang ?? "(code)");
  if (!sameList(names(from), names(to))) {
    problems.push(
      `The fenced blocks must be the same, in the same order: ${names(from).join(", ") || "none"}. The translation has: ${names(to).join(", ") || "none"}.`,
    );
  } else {
    from.blocks.forEach((block, index) => {
      const other = to.blocks[index];
      const name = block.lang ?? "";
      const label = `Block ${index + 1} (${name || "code"})`;
      if (attributeNames(block.meta) !== attributeNames(other.meta))
        problems.push(
          `${label}: the attribute names on the fence line changed.`,
        );
      if (isBlockName(name) || name === "callout") {
        const fixed = fixedPart(name, block.value, block.meta ?? null);
        if (
          fixed !== null &&
          fixed !== fixedPart(name, other.value, other.meta ?? null)
        )
          problems.push(
            `${label}: only its words are translated; its code, names, markers and layout must stay as in the English.`,
          );
      } else if (
        block.value !== other.value ||
        (block.meta ?? "") !== (other.meta ?? "")
      ) {
        problems.push(`${label}: code must be copied exactly.`);
      }
    });
  }
  if (!sameList(from.links, to.links))
    problems.push(
      "The links must keep their addresses: none added, dropped or changed.",
    );
  if (!sameList(from.images, to.images))
    problems.push(
      "The images must keep their addresses: none added, dropped or changed.",
    );
  return problems;
}
