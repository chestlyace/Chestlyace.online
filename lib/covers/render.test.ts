import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CardData } from "./card";
import { CARD_TEMPLATES } from "./card";
import { loadArt, renderCard, renderCover } from "./render";

// Every template draws, for a post and a project, in English and French, with and
// without art. Set CARD_OUT to a folder to keep the images and look at them, and
// CARD_ART to a PNG to draw them over it.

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

describe("renderCover", () => {
  it("draws every template at the cover's 16:9 (D106)", async () => {
    for (const template of CARD_TEMPLATES) {
      const response = await renderCover({ ...post, template });
      const bytes = Buffer.from(await response.arrayBuffer());
      expect([...bytes.subarray(0, 4)]).toEqual(PNG);
      // A PNG's width and height follow its header.
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
        1600, 900,
      ]);
      const out = process.env.CARD_OUT;
      if (out) await writeFile(join(out, `${template}-cover.png`), bytes);
    }
  }, 60_000);
});

describe("the art layer", () => {
  it("draws every template over art", async () => {
    const file = process.env.CARD_ART ?? "public/og/grain.png";
    const url = `data:image/png;base64,${(await readFile(file)).toString("base64")}`;
    for (const template of CARD_TEMPLATES) {
      for (const [name, data] of [
        ["post", post],
        ["project", project],
      ] as const) {
        const response = await renderCard({
          ...data,
          template,
          art: { url, generated: true },
        });
        const bytes = new Uint8Array(await response.arrayBuffer());
        expect([...bytes.slice(0, 4)]).toEqual(PNG);
        const out = process.env.CARD_OUT;
        if (out)
          await writeFile(join(out, `${template}-${name}-art.png`), bytes);
      }
    }
  }, 30_000);
});

describe("loadArt", () => {
  const answer = (type: string, status = 200) =>
    (async () =>
      new Response(new Uint8Array([1, 2, 3]), {
        status,
        headers: { "content-type": type },
      })) as unknown as typeof fetch;

  it("keeps a PNG or JPEG as a data address", async () => {
    expect(await loadArt("https://x/a.jpg", answer("image/jpeg"))).toBe(
      "data:image/jpeg;base64,AQID",
    );
    expect(await loadArt("data:image/png;base64,AQID")).toBe(
      "data:image/png;base64,AQID",
    );
  });

  it("gives up on anything the renderer can't draw, so the plain field shows", async () => {
    expect(await loadArt("https://x/a.webp", answer("image/webp"))).toBeNull();
    expect(
      await loadArt("https://x/a.png", answer("image/png", 404)),
    ).toBeNull();
    const broken = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(await loadArt("https://x/a.png", broken)).toBeNull();
  });
});
