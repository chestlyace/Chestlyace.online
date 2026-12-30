import { describe, expect, it } from "vitest";
import {
  artSource,
  cardDate,
  cardDayMonth,
  cardLabels,
  cardNumber,
  cardPath,
  cardPills,
  cardTemplateOf,
  cardVersion,
  isCardTemplate,
  isGeneratedArt,
  titleSize,
  type CardData,
} from "./card";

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
  template: "pills",
  lang: "fr",
  title: "Alexdy",
  tags: ["Laravel", "PHP"],
  host: "chestlyace.me",
  path: "/fr/projects/alexdy",
  category: "Full Stack",
};

describe("templates", () => {
  it("knows the three templates and falls back to Field", () => {
    expect(isCardTemplate("light")).toBe(true);
    expect(isCardTemplate("poster")).toBe(false);
    expect(cardTemplateOf("pills")).toBe("pills");
    expect(cardTemplateOf(null)).toBe("field");
    expect(cardTemplateOf("nope")).toBe("field");
  });
});

describe("titleSize", () => {
  it("steps down with the title's length (design.md §13.72)", () => {
    expect(titleSize("field", "Alexdy")).toBe(200);
    expect(titleSize("field", "x".repeat(13))).toBe(128);
    expect(titleSize("light", "x".repeat(40))).toBe(128);
    expect(titleSize("light", "x".repeat(70))).toBe(104);
    expect(titleSize("field", "x".repeat(71))).toBe(88);
    expect(titleSize("pills", "Alexdy")).toBe(240);
    expect(titleSize("pills", "x".repeat(30))).toBe(148);
    expect(titleSize("pills", "x".repeat(60))).toBe(120);
    expect(titleSize("pills", "x".repeat(90))).toBe(96);
  });
});

describe("cardPills", () => {
  it("shows four tags, or three on Light, skipping blanks", () => {
    expect(cardPills(post)).toEqual(["mcp", "next.js", "ai", "postgres"]);
    expect(cardPills({ ...post, template: "light" })).toEqual([
      "mcp",
      "next.js",
      "ai",
    ]);
    expect(cardPills({ template: "pills", tags: [" ", "a"] })).toEqual(["a"]);
  });
});

describe("dates and numbers", () => {
  it("formats the date, the day and month, and the number", () => {
    expect(cardDate("2026-11-29T10:00:00Z")).toBe("2026-11-29");
    expect(cardDate(null)).toBeNull();
    expect(cardDayMonth("2026-11-29T10:00:00Z")).toBe("29.11");
    expect(cardNumber(12)).toBe("//012");
    expect(cardNumber(1234)).toBe("//1234");
    expect(cardNumber(null)).toBeNull();
  });
});

describe("cardLabels", () => {
  it("labels a post", () => {
    const l = cardLabels(post);
    expect(l.fieldLeft).toBe("Chestly Ace · Blog");
    expect(l.fieldCentre).toBe("//012");
    expect(l.fieldRight).toBe("2026-11-29");
    expect(l.pillsRight).toBe("Blog · 2026-11-29");
    expect(l.lightLeft).toBe("Blog · Chestly Ace");
    expect(l.lightBig).toBe("29.11");
    expect(l.lightSmall).toBe("[ 8 min read ]");
    expect(l.address).toBe(
      "blog.chestlyace.me/giving-my-portfolio-an-mcp-server",
    );
  });

  it("labels a project, in French", () => {
    const l = cardLabels(project);
    expect(l.fieldLeft).toBe("Chestly Ace · Projet");
    expect(l.fieldCentre).toBeNull();
    expect(l.fieldRight).toBe("Full Stack");
    expect(l.pillsRight).toBe("Projet · Full Stack");
    expect(l.lightBig).toBe("Full Stack");
    expect(l.lightSmall).toBeNull();
    expect(l.address).toBe("chestlyace.me/fr/projects/alexdy");
  });

  it("says the French reading time", () => {
    expect(cardLabels({ ...post, lang: "fr" }).lightSmall).toBe(
      "[ 8 min de lecture ]",
    );
  });

  it("leaves out a missing category", () => {
    expect(cardLabels({ ...project, category: " " }).pillsRight).toBe("Projet");
  });
});

describe("cardPath", () => {
  it("goes through next/image, so the picture stays under WhatsApp's limit", () => {
    const address = (data: CardData) => {
      const url = new URL(cardPath(data), "https://example.test");
      expect(url.pathname).toBe("/_next/image");
      expect(url.searchParams.get("w")).toBe("1200");
      expect(url.searchParams.get("q")).toBe("75");
      return url.searchParams.get("url");
    };
    expect(address(post)).toBe(
      `/api/cards/post/en/giving-my-portfolio-an-mcp-server/${cardVersion(post)}`,
    );
    expect(address(project)).toBe(
      `/api/cards/project/fr/alexdy/${cardVersion(project)}`,
    );
  });

  it("gives a new address when what the card shows changes", () => {
    expect(cardPath({ ...post, title: "Other" })).not.toBe(cardPath(post));
    expect(cardVersion({ ...post, title: "Other" })).not.toBe(
      cardVersion(post),
    );
    expect(cardVersion({ ...post, template: "light" })).not.toBe(
      cardVersion(post),
    );
    expect(cardVersion({ ...post })).toBe(cardVersion(post));
  });
});

describe("the art", () => {
  const origin = "https://blog.chestlyace.me";

  it("tells generated art by its folder", () => {
    expect(
      isGeneratedArt(
        "https://res.cloudinary.com/d/image/upload/v1/portfolio/projects/generated/a.png",
      ),
    ).toBe(true);
    expect(
      isGeneratedArt(
        "https://res.cloudinary.com/d/image/upload/v1/portfolio/blog/a.png",
      ),
    ).toBe(false);
    expect(isGeneratedArt(null)).toBe(false);
  });

  it("asks Cloudinary for a cropped JPEG, grayscale unless generated", () => {
    const uploaded =
      "https://res.cloudinary.com/d/image/upload/f_auto,q_auto/v1/portfolio/blog/a.png";
    expect(artSource({ url: uploaded, generated: false }, origin)).toBe(
      "https://res.cloudinary.com/d/image/upload/c_fill,w_1200,h_630,g_auto,e_grayscale,f_jpg,q_85/v1/portfolio/blog/a.png",
    );
    expect(
      artSource(
        {
          url: "https://res.cloudinary.com/d/image/upload/v1/portfolio/blog/generated/b.png",
          generated: true,
        },
        origin,
      ),
    ).toBe(
      "https://res.cloudinary.com/d/image/upload/c_fill,w_1200,h_630,g_auto,f_jpg,q_85/v1/portfolio/blog/generated/b.png",
    );
  });

  it("leaves other addresses alone, and finds an old file name on the site", () => {
    expect(
      artSource({ url: "https://example.com/a.png", generated: false }, origin),
    ).toBe("https://example.com/a.png");
    expect(artSource({ url: "/hero.png", generated: false }, origin)).toBe(
      "https://blog.chestlyace.me/hero.png",
    );
  });
});
