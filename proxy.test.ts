import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import { config } from "./proxy";

// The matcher is a path pattern whose only construct is a negative lookahead,
// which a RegExp reads the same way.
const matches = (path: string) =>
  config.matcher.some((pattern) => new RegExp(`^${pattern}$`).test(path));

describe("proxy matcher", () => {
  it.each([
    "/",
    "/projects/alexdy",
    "/resume.pdf",
    "/sitemap.xml",
    "/admin",
    // A page's Share card is a route (D95).
    "/my-post/og.png",
    "/fr/projects/alexdy/og.png",
    "/invite/og.png",
  ])("runs for %s", (path) => {
    expect(matches(path)).toBe(true);
  });

  it.each([
    "/_next/static/chunks/a.js",
    "/_next/image",
    "/hero.webp",
    "/favicon.ico",
    "/og/main.webp",
    "/og/grain.png",
    "/brand/og.png.webp",
  ])("leaves %s alone", (path) => {
    expect(matches(path)).toBe(false);
  });

  // The same, as Next reads the pattern.
  it.each([
    ["/my-post/og.png", true],
    ["/fr/projects/alexdy/og.png", true],
    ["/hero.png", false],
    ["/og/grain.png", false],
  ] as const)("Next runs it for %s: %s", (url, expected) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(expected);
  });
});

describe("proxy on the private host (#195)", () => {
  it("keeps us.chestlyace.me out of search engines, caches and referrers", async () => {
    const { NextRequest } = await import("next/server");
    const { proxy } = await import("./proxy");
    const response = proxy(
      new NextRequest("https://us.chestlyace.me/", {
        headers: { host: "us.chestlyace.me" },
      }),
    );
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("proxy on Darkroom's host (D104)", () => {
  it("keeps it out of search engines, on every page and card", async () => {
    const { NextRequest } = await import("next/server");
    const { proxy } = await import("./proxy");
    for (const path of ["/", "/fr", "/bcdfghj", "/invite/og.png"]) {
      const response = proxy(
        new NextRequest(`https://darkroom.chestlyace.me${path}`, {
          headers: { host: "darkroom.chestlyace.me" },
        }),
      );
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
  });
});
