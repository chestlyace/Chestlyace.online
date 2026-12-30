import { FRENCH_PUBLIC, splitLang, type Lang } from "./i18n";

export const SITES = {
  main: { host: "chestlyace.me", devHost: "localhost:3000" },
  creatives: {
    host: "creatives.chestlyace.me",
    devHost: "creatives.localhost:3000",
  },
  // The tech events the owner showed up for (D98).
  community: {
    host: "community.chestlyace.me",
    devHost: "community.localhost:3000",
  },
  blog: { host: "blog.chestlyace.me", devHost: "blog.localhost:3000" },
  // The owner's panel (D71): a host of its own, never listed in the public
  // Sites menu or footer.
  admin: {
    host: "admin.chestlyace.me",
    devHost: "admin.localhost:3000",
  },
  // A private, passphrase-locked page (#195): one encrypted file on every path,
  // never listed anywhere and kept out of search engines.
  us: { host: "us.chestlyace.me", devHost: "us.localhost:3000" },
  // Anonymous messages (D104): a page people reach from a link the owner shares, in
  // both languages, but never listed in the other sites' menus nor in search engines.
  darkroom: {
    host: "darkroom.chestlyace.me",
    devHost: "darkroom.localhost:3000",
  },
} as const;

export type SiteKey = keyof typeof SITES;

export const SITE_KEYS = Object.keys(SITES) as SiteKey[];

// The sites visitors can go to.
export type PublicSiteKey = Exclude<SiteKey, "admin" | "us" | "darkroom">;
export const PUBLIC_SITE_KEYS = SITE_KEYS.filter(
  (key): key is PublicSiteKey =>
    key !== "admin" && key !== "us" && key !== "darkroom",
);

/**
 * Whether Community is open to everyone (docs/architecture.md, D98). While it is `false`
 * its host still answers, so the owner can try it, but search engines are turned away and
 * no other site lists it.
 */
export const COMMUNITY_PUBLIC: boolean = true;

/** What the other sites' menus and footers list. */
export const LISTED_SITE_KEYS = PUBLIC_SITE_KEYS.filter(
  (key) => key !== "community" || COMMUNITY_PUBLIC,
);

/** The sites with the shared header and footer; Community has its own. */
export type SharedChromeSite = Exclude<PublicSiteKey, "community">;

export const SITE_LABELS: Record<SiteKey, string> = {
  main: "Dev",
  creatives: "Creatives",
  community: "Community",
  blog: "Blog",
  admin: "Admin",
  us: "Us",
  darkroom: "Darkroom",
};

export const PREVIEW_SITE_COOKIE = "preview-site";

export function isSiteKey(value: unknown): value is SiteKey {
  return typeof value === "string" && Object.hasOwn(SITES, value);
}

function hostname(host: string): string {
  return host.split(":")[0].toLowerCase();
}

export function siteFromHost(host: string | null | undefined): SiteKey {
  if (!host) return "main";
  const name = hostname(host);
  for (const key of SITE_KEYS) {
    const site = SITES[key];
    if (name === hostname(site.host) || name === hostname(site.devHost)) {
      return key;
    }
  }
  return "main";
}

const URL_OVERRIDES: Record<SiteKey, string | undefined> = {
  main: process.env.NEXT_PUBLIC_MAIN_URL,
  creatives: process.env.NEXT_PUBLIC_CREATIVES_URL,
  community: process.env.NEXT_PUBLIC_COMMUNITY_URL,
  blog: process.env.NEXT_PUBLIC_BLOG_URL,
  admin: process.env.NEXT_PUBLIC_ADMIN_URL,
  us: undefined,
  darkroom: process.env.NEXT_PUBLIC_DARKROOM_URL,
};

export function siteUrl(site: SiteKey, path = "/"): string {
  const override = URL_OVERRIDES[site];
  if (override) return new URL(path, override).toString();

  // Vercel previews serve every site from one branch URL, selected by ?site=.
  const branchUrl = process.env.VERCEL_BRANCH_URL;
  if (process.env.VERCEL_ENV === "preview" && branchUrl) {
    const url = new URL(path, `https://${branchUrl}`);
    url.searchParams.set("site", site);
    return url.toString();
  }

  const base =
    process.env.NODE_ENV === "development"
      ? `http://${SITES[site].devHost}`
      : `https://${SITES[site].host}`;
  return new URL(path, base).toString();
}

// Whether `?site=` and unpublished French may be used: in development and on Vercel
// previews, never in production. Production is told by NODE_ENV (`next start` and
// every Vercel build set it), not by VERCEL_ENV, which is unset on the server and
// can be left over as "development" in an env file pulled from Vercel.
export function overridesAllowed(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.NODE_ENV !== "production" || env.VERCEL_ENV === "preview";
}

export type RoutingInput = {
  host: string | null;
  pathname: string;
  /** The query string with its "?", when there is one. */
  search?: string;
  siteParam: string | null;
  siteCookie: string | undefined;
  allowOverride: boolean;
};

export type RoutingDecision =
  | { kind: "not-found" }
  | { kind: "redirect"; location: string }
  | { kind: "pass-through"; site: SiteKey }
  /** The same page without `/en` in its address (a permanent redirect, same host). */
  | { kind: "redirect-path"; pathname: string }
  | {
      kind: "rewrite";
      site: SiteKey;
      pathname: string;
      /** The language of a public site's page; the admin has none. */
      lang?: Lang;
      setPreviewCookie?: SiteKey;
    };

// Every API route answers on one host (D71); on any other host it is a 404.
// Anything not listed here is main's. `/api/revalidate` (the creatives CMS
// webhook) is the one that doesn't care which host it arrives on.
const API_OWNERS: [prefix: string, owner: SiteKey | "any"][] = [
  ["/api/auth", "admin"],
  ["/api/admin", "admin"],
  ["/api/revalidate", "any"],
  // The card in a link preview and as a cover: `next/image` asks for both from inside
  // the server, with no host.
  ["/api/cards", "any"],
  ["/api/covers", "any"],
  ["/api/contact", "main"],
  ["/api/blog", "blog"],
  ["/api/reader", "blog"],
  ["/api/darkroom", "darkroom"],
];

function apiOwner(pathname: string): SiteKey | "any" {
  for (const [prefix, owner] of API_OWNERS) {
    if (startsWithSegment(pathname, prefix)) return owner;
  }
  return "main";
}

function startsWithSegment(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

// Old addresses on the main host (ia-content.md §6). The old site's pages are
// sections now, the design and photography pages live on the creatives site, and
// the admin has its own host. Matching ignores a trailing slash.
function legacyDestination(pathname: string): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  switch (path) {
    case "/software-development.html":
      return siteUrl("main", "/#services");
    case "/graphic-design.html":
    case "/photography.html":
      return siteUrl("creatives", "/services");
  }
  if (path === "/admin" || startsWithSegment(path, "/admin")) {
    return siteUrl("admin", "/");
  }
  return null;
}

export function decideRoute(input: RoutingInput): RoutingDecision {
  // www.chestlyace.me is the same site: one address for search engines.
  if (
    input.host &&
    hostname(input.host) === `www.${hostname(SITES.main.host)}`
  ) {
    return {
      kind: "redirect",
      location: new URL(
        input.pathname + (input.search ?? ""),
        siteUrl("main"),
      ).toString(),
    };
  }

  let site = siteFromHost(input.host);
  let setPreviewCookie: SiteKey | undefined;

  if (input.allowOverride) {
    if (isSiteKey(input.siteParam)) {
      site = input.siteParam;
      setPreviewCookie = input.siteParam;
    } else if (isSiteKey(input.siteCookie)) {
      site = input.siteCookie;
    }
  }

  if (startsWithSegment(input.pathname, "/api")) {
    const owner = apiOwner(input.pathname);
    if (owner !== "any" && owner !== site) return { kind: "not-found" };
    return { kind: "pass-through", site };
  }

  // The private host is one page on every path, with no language (#195).
  if (site === "us") {
    const pathname =
      input.pathname === "/robots.txt" ? "/sites/us/robots.txt" : "/sites/us";
    return { kind: "rewrite", site, pathname, setPreviewCookie };
  }

  if (site === "main") {
    const destination = legacyDestination(input.pathname);
    if (destination) return { kind: "redirect", location: destination };
  }

  // The admin has no language and is never translated (docs/i18n.md §1).
  if (site === "admin") {
    const pathname =
      input.pathname === "/"
        ? `/sites/${site}`
        : `/sites/${site}${input.pathname}`;
    return { kind: "rewrite", site, pathname, setPreviewCookie };
  }

  // A public site's pages live under `[lang]` (docs/i18n.md §3): `/fr/x` is French,
  // everything else English, and `/en/x` is not an address (the plain one is).
  const { lang, rest } = splitLang(input.pathname);
  if (lang === "en") return { kind: "redirect-path", pathname: rest };
  const language: Lang = lang ?? "en";
  // French stays unreachable in production until the last build step opens it.
  if (language === "fr" && !FRENCH_PUBLIC && !input.allowOverride) {
    return { kind: "not-found" };
  }
  // The site-level files have no language: one robots.txt, one sitemap.
  if (SITE_LEVEL_FILES.has(rest)) {
    if (lang) return { kind: "not-found" };
    return {
      kind: "rewrite",
      site,
      pathname: `/sites/${site}${rest}`,
      setPreviewCookie,
    };
  }
  const base = `/sites/${site}/${language}`;
  return {
    kind: "rewrite",
    site,
    lang: language,
    pathname: rest === "/" ? base : `${base}${rest}`,
    setPreviewCookie,
  };
}

const SITE_LEVEL_FILES = new Set(["/robots.txt", "/sitemap.xml"]);

/**
 * Whether a rewritten path is a shared blog draft (`/sites/blog/<lang>/drafts/<token>`,
 * D93, design.md §14.27): a private page the proxy keeps out of search engines, caches
 * and referrers.
 */
export function isSharedDraftPath(pathname: string): boolean {
  return /^\/sites\/blog\/(?:en|fr)\/drafts\/[^/]+(?:\/cover)?\/?$/.test(
    pathname,
  );
}
