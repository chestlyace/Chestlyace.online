import { describe, expect, it, vi } from "vitest";
import {
  decideRoute,
  isSharedDraftPath,
  overridesAllowed,
  LISTED_SITE_KEYS,
  PUBLIC_SITE_KEYS,
  siteFromHost,
  type RoutingInput,
} from "@/lib/sites";

describe("siteFromHost", () => {
  it.each([
    ["chestlyace.me", "main"],
    ["creatives.chestlyace.me", "creatives"],
    ["blog.chestlyace.me", "blog"],
    ["admin.chestlyace.me", "admin"],
    ["admin.localhost:3000", "admin"],
    ["localhost:3000", "main"],
    ["creatives.localhost:3000", "creatives"],
    ["blog.localhost:4000", "blog"],
    ["BLOG.Chestlyace.Me", "blog"],
  ])("%s → %s", (host, site) => {
    expect(siteFromHost(host)).toBe(site);
  });

  it.each([null, undefined, "", "example.com", "my-app-git-branch.vercel.app"])(
    "unknown host %s → main",
    (host) => {
      expect(siteFromHost(host)).toBe("main");
    },
  );
});

describe("decideRoute", () => {
  const base: RoutingInput = {
    host: "chestlyace.me",
    pathname: "/",
    siteParam: null,
    siteCookie: undefined,
    allowOverride: false,
  };

  it("rewrites the root of each host to its site folder", () => {
    expect(decideRoute(base)).toEqual({
      kind: "rewrite",
      site: "main",
      lang: "en",
      pathname: "/sites/main/en",
    });
    expect(decideRoute({ ...base, host: "blog.chestlyace.me" })).toMatchObject({
      kind: "rewrite",
      pathname: "/sites/blog/en",
    });
  });

  it("keeps the rest of the path", () => {
    expect(
      decideRoute({
        ...base,
        host: "creatives.chestlyace.me",
        pathname: "/a/b",
      }),
    ).toMatchObject({ pathname: "/sites/creatives/en/a/b" });
  });

  it("cannot reach another site's folder by path", () => {
    expect(decideRoute({ ...base, pathname: "/sites/blog" })).toMatchObject({
      pathname: "/sites/main/en/sites/blog",
    });
  });

  it.each(["/api", "/api/x", "/api/contact", "/api/portfolio"])(
    "returns 404 for %s on creatives, blog and admin",
    (pathname) => {
      for (const host of [
        "creatives.chestlyace.me",
        "blog.chestlyace.me",
        "admin.chestlyace.me",
      ]) {
        expect(decideRoute({ ...base, host, pathname })).toEqual({
          kind: "not-found",
        });
      }
    },
  );

  it.each(["/api/auth/login", "/api/auth/logout", "/api/admin/skills"])(
    "serves %s on the admin host only",
    (pathname) => {
      expect(
        decideRoute({ ...base, host: "admin.chestlyace.me", pathname }),
      ).toEqual({ kind: "pass-through", site: "admin" });
      for (const host of [
        "chestlyace.me",
        "creatives.chestlyace.me",
        "blog.chestlyace.me",
      ]) {
        expect(decideRoute({ ...base, host, pathname })).toEqual({
          kind: "not-found",
        });
      }
    },
  );

  it.each(["/api/blog/posts/hello/like", "/api/reader/callback/github"])(
    "serves %s on the blog host only",
    (pathname) => {
      expect(
        decideRoute({ ...base, host: "blog.chestlyace.me", pathname }),
      ).toEqual({ kind: "pass-through", site: "blog" });
      for (const host of [
        "chestlyace.me",
        "creatives.chestlyace.me",
        "admin.chestlyace.me",
      ]) {
        expect(decideRoute({ ...base, host, pathname })).toEqual({
          kind: "not-found",
        });
      }
    },
  );

  it.each(["/api/covers/en/a-post/abc", "/api/cards/post/en/a-post/abc"])(
    "serves %s with no host, as next/image asks for it (D106, D107)",
    (pathname) => {
      for (const host of [null, "blog.chestlyace.me", "chestlyace.me"])
        expect(decideRoute({ ...base, host, pathname })).toMatchObject({
          kind: "pass-through",
        });
    },
  );

  it("serves /api/revalidate on every host", () => {
    for (const host of [
      "chestlyace.me",
      "creatives.chestlyace.me",
      "admin.chestlyace.me",
    ]) {
      expect(
        decideRoute({ ...base, host, pathname: "/api/revalidate" }),
      ).toMatchObject({ kind: "pass-through" });
    }
  });

  it("keeps the admin's pages on the admin host", () => {
    expect(
      decideRoute({
        ...base,
        host: "admin.chestlyace.me",
        pathname: "/login",
      }),
    ).toEqual({
      kind: "rewrite",
      site: "admin",
      pathname: "/sites/admin/login",
    });
    expect(decideRoute({ ...base, host: "admin.chestlyace.me" })).toMatchObject(
      { pathname: "/sites/admin" },
    );
  });

  it("passes /api through untouched on main", () => {
    expect(decideRoute({ ...base, pathname: "/api/portfolio" })).toEqual({
      kind: "pass-through",
      site: "main",
    });
  });

  it("sends /admin on main to the admin host (the old panel's address)", () => {
    expect(decideRoute({ ...base, pathname: "/admin" })).toEqual({
      kind: "redirect",
      location: "https://admin.chestlyace.me/",
    });
  });

  it("does not treat /administrator as /admin", () => {
    expect(
      decideRoute({
        ...base,
        host: "blog.chestlyace.me",
        pathname: "/administrator",
      }),
    ).toMatchObject({
      kind: "rewrite",
      pathname: "/sites/blog/en/administrator",
    });
  });

  describe("preview override", () => {
    const preview = { ...base, host: "x.vercel.app", allowOverride: true };

    it("uses ?site= and asks for the cookie to be set", () => {
      expect(decideRoute({ ...preview, siteParam: "blog" })).toEqual({
        kind: "rewrite",
        site: "blog",
        lang: "en",
        pathname: "/sites/blog/en",
        setPreviewCookie: "blog",
      });
    });

    it("falls back to the cookie", () => {
      expect(
        decideRoute({ ...preview, siteCookie: "creatives" }),
      ).toMatchObject({
        site: "creatives",
        setPreviewCookie: undefined,
      });
    });

    it("lets ?site= replace the cookie", () => {
      expect(
        decideRoute({ ...preview, siteParam: "main", siteCookie: "blog" }),
      ).toMatchObject({ site: "main", setPreviewCookie: "main" });
    });

    it.each(["toString", "constructor", "__proto__", "hasOwnProperty"])(
      "ignores inherited property name %s",
      (value) => {
        expect(
          decideRoute({ ...preview, siteParam: value, siteCookie: value }),
        ).toMatchObject({ site: "main", setPreviewCookie: undefined });
      },
    );

    it("ignores invalid values", () => {
      expect(
        decideRoute({ ...preview, siteParam: "nope", siteCookie: "nope" }),
      ).toMatchObject({ site: "main" });
    });

    it("can preview the admin", () => {
      expect(decideRoute({ ...preview, siteParam: "admin" })).toMatchObject({
        site: "admin",
        pathname: "/sites/admin",
      });
    });

    it("applies each API route's host rule to the overridden site", () => {
      expect(
        decideRoute({
          ...preview,
          siteParam: "blog",
          pathname: "/api/contact",
        }),
      ).toEqual({ kind: "not-found" });
      expect(
        decideRoute({
          ...preview,
          siteParam: "admin",
          pathname: "/api/auth/login",
        }),
      ).toEqual({ kind: "pass-through", site: "admin" });
    });
  });

  it("ignores ?site= and the cookie in production", () => {
    expect(
      decideRoute({ ...base, siteParam: "blog", siteCookie: "creatives" }),
    ).toMatchObject({ site: "main", setPreviewCookie: undefined });
  });
});

describe("languages in the address (docs/i18n.md §2–§3)", () => {
  const base: RoutingInput = {
    host: "chestlyace.me",
    pathname: "/",
    siteParam: null,
    siteCookie: undefined,
    allowOverride: true, // French is reachable in previews and development
  };

  it("rewrites a French address to the site's French folder", () => {
    expect(decideRoute({ ...base, pathname: "/fr" })).toEqual({
      kind: "rewrite",
      site: "main",
      lang: "fr",
      pathname: "/sites/main/fr",
    });
    expect(
      decideRoute({
        ...base,
        host: "blog.chestlyace.me",
        pathname: "/fr/some-post",
      }),
    ).toMatchObject({ lang: "fr", pathname: "/sites/blog/fr/some-post" });
  });

  it("serves English from its own folder, whatever the path", () => {
    expect(decideRoute({ ...base, pathname: "/projects/x" })).toMatchObject({
      lang: "en",
      pathname: "/sites/main/en/projects/x",
    });
  });

  it("does not take a longer first segment for a language", () => {
    expect(decideRoute({ ...base, pathname: "/frequently" })).toMatchObject({
      lang: "en",
      pathname: "/sites/main/en/frequently",
    });
    expect(decideRoute({ ...base, pathname: "/english" })).toMatchObject({
      lang: "en",
      pathname: "/sites/main/en/english",
    });
  });

  it("sends /en/… to the plain address", () => {
    expect(decideRoute({ ...base, pathname: "/en/projects/x" })).toEqual({
      kind: "redirect-path",
      pathname: "/projects/x",
    });
    expect(decideRoute({ ...base, pathname: "/en" })).toEqual({
      kind: "redirect-path",
      pathname: "/",
    });
  });

  it("keeps robots.txt and the sitemap at the site's level, in English only", () => {
    expect(decideRoute({ ...base, pathname: "/robots.txt" })).toMatchObject({
      kind: "rewrite",
      pathname: "/sites/main/robots.txt",
    });
    expect(
      decideRoute({
        ...base,
        host: "blog.chestlyace.me",
        pathname: "/sitemap.xml",
      }),
    ).toMatchObject({ pathname: "/sites/blog/sitemap.xml" });
    expect(decideRoute({ ...base, pathname: "/fr/robots.txt" })).toEqual({
      kind: "not-found",
    });
  });

  it("serves French in production now that it is switched on (11b.6)", () => {
    expect(
      decideRoute({ ...base, allowOverride: false, pathname: "/fr/projects" }),
    ).toMatchObject({ kind: "rewrite", lang: "fr" });
    // English is unaffected.
    expect(
      decideRoute({ ...base, allowOverride: false, pathname: "/projects" }),
    ).toMatchObject({ kind: "rewrite", lang: "en" });
  });

  it("has no language on the admin or the API", () => {
    expect(
      decideRoute({
        ...base,
        host: "admin.chestlyace.me",
        pathname: "/fr/anything",
      }),
    ).toEqual({
      kind: "rewrite",
      site: "admin",
      pathname: "/sites/admin/fr/anything",
    });
    expect(decideRoute({ ...base, pathname: "/api/contact" })).toEqual({
      kind: "pass-through",
      site: "main",
    });
  });
});

describe("siteUrl", () => {
  it("uses production hosts by default", async () => {
    const { siteUrl } = await import("@/lib/sites");
    expect(siteUrl("blog", "/hello")).toBe("https://blog.chestlyace.me/hello");
    expect(siteUrl("main")).toBe("https://chestlyace.me/");
  });

  it("uses NEXT_PUBLIC_*_URL overrides", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_CREATIVES_URL", "https://preview.example.com");
    const { siteUrl } = await import("@/lib/sites");
    expect(siteUrl("creatives", "/work")).toBe(
      "https://preview.example.com/work",
    );
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("stays on the branch URL with ?site= on Vercel previews", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_BRANCH_URL", "app-git-feature-me.vercel.app");
    const { siteUrl } = await import("@/lib/sites");
    expect(siteUrl("blog")).toBe(
      "https://app-git-feature-me.vercel.app/?site=blog",
    );
    expect(siteUrl("creatives", "/work")).toBe(
      "https://app-git-feature-me.vercel.app/work?site=creatives",
    );
    vi.unstubAllEnvs();
  });

  it("ignores the branch URL outside previews", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_BRANCH_URL", "app-git-main-me.vercel.app");
    const { siteUrl } = await import("@/lib/sites");
    expect(siteUrl("blog")).toBe("https://blog.chestlyace.me/");
    vi.unstubAllEnvs();
  });
});

describe("old addresses (ia-content.md §6)", () => {
  const base: RoutingInput = {
    host: "chestlyace.me",
    pathname: "/",
    siteParam: null,
    siteCookie: undefined,
    allowOverride: false,
  };
  const at = (pathname: string, host = "chestlyace.me") =>
    decideRoute({ ...base, host, pathname });

  it.each([
    ["/software-development.html", "https://chestlyace.me/#services"],
    ["/software-development.html/", "https://chestlyace.me/#services"],
    ["/graphic-design.html", "https://creatives.chestlyace.me/services"],
    ["/photography.html", "https://creatives.chestlyace.me/services"],
    ["/admin", "https://admin.chestlyace.me/"],
    ["/admin/", "https://admin.chestlyace.me/"],
    ["/admin/index.html", "https://admin.chestlyace.me/"],
  ])("%s goes to %s", (pathname, location) => {
    expect(at(pathname)).toEqual({ kind: "redirect", location });
  });

  it("only redirects on the main host", () => {
    for (const host of [
      "creatives.chestlyace.me",
      "blog.chestlyace.me",
      "admin.chestlyace.me",
    ]) {
      expect(at("/admin", host).kind).toBe("rewrite");
      expect(at("/photography.html", host).kind).toBe("rewrite");
    }
  });

  it("leaves lookalikes alone", () => {
    expect(at("/administrators").kind).toBe("rewrite");
    expect(at("/projects/admin").kind).toBe("rewrite");
    expect(at("/software-development").kind).toBe("rewrite");
  });

  it("sends www to the main address, keeping the path and query", () => {
    expect(
      decideRoute({
        ...base,
        host: "www.chestlyace.me",
        pathname: "/projects/alexdy",
        search: "?utm_source=x",
      }),
    ).toEqual({
      kind: "redirect",
      location: "https://chestlyace.me/projects/alexdy?utm_source=x",
    });
    expect(decideRoute({ ...base, host: "www.chestlyace.me" })).toEqual({
      kind: "redirect",
      location: "https://chestlyace.me/",
    });
  });

  it("follows the preview override when asked for another site", () => {
    expect(
      decideRoute({
        ...base,
        host: "x.vercel.app",
        pathname: "/admin",
        siteParam: "creatives",
        allowOverride: true,
      }).kind,
    ).toBe("rewrite");
  });
});

describe("isSharedDraftPath (D93)", () => {
  it.each([
    "/sites/blog/en/drafts/abc",
    "/sites/blog/fr/drafts/abc",
    "/sites/blog/en/drafts/abc/",
    "/sites/blog/en/drafts/abc/cover",
  ])("is true for %s", (path) => {
    expect(isSharedDraftPath(path)).toBe(true);
  });

  it.each([
    "/sites/blog/en/drafts",
    "/sites/blog/en/a-post",
    "/sites/main/en/drafts/abc",
    "/sites/blog/en/drafts/abc/more",
  ])("is false for %s", (path) => {
    expect(isSharedDraftPath(path)).toBe(false);
  });

  it("matches what decideRoute rewrites a blog draft address to", () => {
    for (const pathname of ["/drafts/abc", "/fr/drafts/abc"]) {
      const decision = decideRoute({
        host: "blog.chestlyace.me",
        pathname,
        siteParam: null,
        siteCookie: undefined,
        allowOverride: true,
      });
      expect(decision.kind).toBe("rewrite");
      if (decision.kind === "rewrite")
        expect(isSharedDraftPath(decision.pathname)).toBe(true);
    }
  });
});

describe("overridesAllowed", () => {
  it.each([
    ["development", { NODE_ENV: "development" }, true],
    ["self-hosted production (next start)", { NODE_ENV: "production" }, false],
    [
      "self-hosted production with a pulled VERCEL_ENV",
      { NODE_ENV: "production", VERCEL_ENV: "development" },
      false,
    ],
    ["Vercel preview", { NODE_ENV: "production", VERCEL_ENV: "preview" }, true],
    [
      "Vercel production",
      { NODE_ENV: "production", VERCEL_ENV: "production" },
      false,
    ],
  ])("%s", (_, env, expected) => {
    expect(overridesAllowed(env as NodeJS.ProcessEnv)).toBe(expected);
  });
});

describe("the private host us.chestlyace.me (#195)", () => {
  const us: RoutingInput = {
    host: "us.chestlyace.me",
    pathname: "/",
    siteParam: null,
    siteCookie: undefined,
    allowOverride: false,
  };

  it.each([
    ["us.chestlyace.me", "us"],
    ["us.localhost:3000", "us"],
  ])("%s → %s", (host, site) => {
    expect(siteFromHost(host)).toBe(site);
  });

  it.each(["/", "/anything/deep", "/fr", "/en/x", "/index.html"])(
    "%s serves the one page, with no language",
    (pathname) => {
      expect(decideRoute({ ...us, pathname })).toEqual({
        kind: "rewrite",
        site: "us",
        pathname: "/sites/us",
      });
    },
  );

  it("has its own robots.txt", () => {
    expect(decideRoute({ ...us, pathname: "/robots.txt" })).toEqual({
      kind: "rewrite",
      site: "us",
      pathname: "/sites/us/robots.txt",
    });
  });

  it("answers no API", () => {
    expect(decideRoute({ ...us, pathname: "/api/contact" })).toEqual({
      kind: "not-found",
    });
  });

  it("is never listed as a public site", () => {
    expect(PUBLIC_SITE_KEYS).not.toContain("us");
  });
});

describe("community.chestlyace.me (D98)", () => {
  const at = (pathname: string, host = "community.chestlyace.me") =>
    decideRoute({
      host,
      pathname,
      siteParam: null,
      siteCookie: undefined,
      allowOverride: false,
    });

  it("answers on its own host, in both languages", () => {
    expect(siteFromHost("community.localhost:3000")).toBe("community");
    expect(at("/")).toMatchObject({ pathname: "/sites/community/en" });
    expect(at("/fr/events/example")).toMatchObject({
      pathname: "/sites/community/fr/events/example",
    });
    expect(at("/robots.txt")).toMatchObject({
      pathname: "/sites/community/robots.txt",
    });
    expect(at("/api/admin/community-events")).toEqual({ kind: "not-found" });
  });

  it("is in every site's menu, after Creatives", () => {
    expect(PUBLIC_SITE_KEYS).toEqual([
      "main",
      "creatives",
      "community",
      "blog",
    ]);
    expect(LISTED_SITE_KEYS).toEqual(PUBLIC_SITE_KEYS);
  });
});

describe("darkroom.chestlyace.me (D104)", () => {
  const at = (pathname: string, host = "darkroom.chestlyace.me") =>
    decideRoute({
      host,
      pathname,
      siteParam: null,
      siteCookie: undefined,
      allowOverride: false,
    });

  it("answers on its own host, in both languages", () => {
    expect(siteFromHost("darkroom.localhost:3000")).toBe("darkroom");
    expect(at("/")).toMatchObject({ pathname: "/sites/darkroom/en" });
    expect(at("/fr/bcdfghj")).toMatchObject({
      pathname: "/sites/darkroom/fr/bcdfghj",
    });
    expect(at("/bcdfghj/og.png")).toMatchObject({
      pathname: "/sites/darkroom/en/bcdfghj/og.png",
    });
    expect(at("/robots.txt")).toMatchObject({
      pathname: "/sites/darkroom/robots.txt",
    });
  });

  it("takes messages on its own host only, and none of the admin's calls", () => {
    expect(at("/api/darkroom/messages")).toMatchObject({
      kind: "pass-through",
    });
    expect(at("/api/darkroom/messages", "chestlyace.me")).toEqual({
      kind: "not-found",
    });
    expect(at("/api/admin/darkroom/settings")).toEqual({ kind: "not-found" });
  });

  it("is in no site's menu", () => {
    expect(PUBLIC_SITE_KEYS).not.toContain("darkroom");
    expect(LISTED_SITE_KEYS).not.toContain("darkroom");
  });
});
