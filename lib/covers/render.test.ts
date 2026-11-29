import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CardData } from "./card";
import { CARD_TEMPLATES } from "./card";
import { renderCard } from "./render";

// Every template draws, for a post and a project, in English and French. Set
// CARD_OUT to a folder to keep the images and look at them.

const post: CardData = {
  kind: "post",
  template: "field",
  lang: "en",
  title: "Giving my portfolio an MCP server",
  tags: ["mcp", "next.js", "ai", "postgres", "extra"],
  host: "blog.chestlyace.me",
  path: "/giving-my-portfolio-an-mcp-server",
  date: "2026-11-29T10:00:00Z",
  number: 12,
  readingMinutes: 8,
};

const project: CardData = {
  kind: "project",
  template: "field",
  lang: "en",
  title: "Alexdy",
  tags: ["Laravel", "PHP", "Tailwind", "MySQL"],
  host: "chestlyace.me",
  path: "/projects/alexdy",
  category: "Full Stack",
};

const french: CardData = {
  ...post,
  lang: "fr",
  title:
    "Donner un serveur MCP à mon portfolio, et ce que j'en ai appris en chemin",
  path: "/fr/giving-my-portfolio-an-mcp-server",
};

const PNG = [0x89, 0x50, 0x4e, 0x47];

describe("renderCard", () => {
  for (const template of CARD_TEMPLATES) {
    for (const [name, data] of [
      ["post", post],
      ["project", project],
      ["french", french],
    ] as const) {
      it(`draws ${template} for a ${name}`, async () => {
        const response = await renderCard({ ...data, template });
        const bytes = new Uint8Array(await response.arrayBuffer());
        expect([...bytes.slice(0, 4)]).toEqual(PNG);
        expect(response.headers.get("content-type")).toBe("image/png");
        const out = process.env.CARD_OUT;
        if (out) await writeFile(join(out, `${template}-${name}.png`), bytes);
      }, 20_000);
    }
  }
});
