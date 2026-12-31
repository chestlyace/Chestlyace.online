# Development Phases

**Status: approved by the owner (PR #4).**

Work moves one phase at a time. A phase is **Done** only when the owner has
merged its pull request (`instructions.md` §1). Each phase is one GitHub issue
and one pull request unless the owner agrees to split it.

**Blocking questions** must be answered by the owner (see `open-questions.md`)
before the phase starts.

| # | Phase | Status | Blocking questions |
|---|---|---|---|
| 0 | Planning & workflow | Done | — |
| 1 | Project scaffold | Done | Q2, Q3 (decided) |
| 2 | Multi-tenant routing | Done | — |
| 3 | Design system & shared layout | Done (placeholder baseline, D30) | Q13, Q18 (decided) |
| 4 | Database | Done | Q19 (decided) |
| 5 | Main site homepage | Done (5a: PRs #18–#24; 5b: PRs #26–#36). Q5 stays open: the About text is a placeholder | Q4, Q6–Q11, Q22 answered (issue #15); Q5 open |
| 6 | Admin panel | 6a done (PR #38); 6b.1 done (PR #40); 6b.2 done (PR #42); 6b.3 done (PR #44); 6b.4 done (PR #46) | Q14, Q15, Q21 (decided) |
| 7 | SEO & redirects | Done (7.1: PR #48; 7.2: PR #50) | — |
| 8 | Main site launch | 8.1 done (PR #52); 8.2 done (PR #54); 8.3 done (PR #56); 8.4a done (PR #58); 8.4b done (PR #60); then the owner runs the cutover (`docs/launch.md`) | Q17, Q20 (answered 2026-10-07) |
| 9 | Blog | 9a done (PR #62); 9b.1 done (PR #64); 9b.2 done (PR #66); 9b.3a done (PR #68); 9b.3b done (PR #70); 9b.3c done (PR #72); 9b.4 done (PR #74); 9b.5a done (PR #76); 9b.5b done (PR #78); 9b.5c done (PR #80); 9b.6a done (PR #82); 9b.6b done (PR #84); 9b.7 done (PR #86) | Q12 (blog: decided), Q16 (decided) |
| 10 | Creatives site | 10a done (PR #88); 10b.1 done (PR #90); 10b.2 done (PR #92); 10b.3 done (PR #94); 10b.4 done (PR #96); 10b.5 done (PR #98); 10b.6 done (PR #100); 10b.7 done (PR #102); 10c launch prep done (PR #104) | Q1, Q12 (decided 2026-10-08) |
| 11 | Languages (English and French) | 11a design done (PR #110); 11b.1 done (PR #112); 11b.2 done (PR #114); 11b.3 done (PR #116); 11b.4 done (PR #118); 11b.5 done (PR #120); 11b.6 done (PR #124) | Decided 2026-10-10 (D89) |
| 12 | Loading states and not-found pages | 12a design done (PR #122); 12b.1 done (PR #126); 12b.2 done (PR #128); 12b.3 done (PR #130); 12b.4 done (PR #132) | Decided 2026-10-11 (D91) |
| 13 | MCP server | 13a design done (PR #122); 13b.1 done (PR #134); 13b.2 done (PR #136); 13b.3 done (PR #138); 13b.4 done (PR #140); 13b.5 done (PR #166); 13b.6 done (PR #167); the draft-sharing tools followed as S.4 (D93, PR #169) | Decided 2026-10-11 (D92) |
| 14 | Community site | 14a done (PR #202); 14b.1 done (PR #204); 14b.2 done (PR #206); 14b.3 done (PR #208); 14b.4 done (PR #212); 14b.5 done (PR #216); 14c.1 done (PR #221); 14c.2 done (PR #223); 14c.3 done (PR #227); 14c.4 done (PR #229); 14c.5 done (PR #231); 14c.6 done (PR #233) | Decided 2026-12-26 (D98) |
| 15 | Draft with AI | 15a design done (PR #235); 15b.1 done (PR #237); 15b.2 done (PR #239); 15b.3 in review (issue #240) | Decided 2026-12-28 (D101) |

The main site ships first (Phases 1–8). The blog and creatives site follow on
the same foundation.

**Design steps (D30).** Every phase that builds pages (5, 6, 9, 10) starts with a
**design step** (`a`): a docs-only pull request that writes the specs into
`design.md` §13–14 — components first, then sections — from the owner's
references. The **build step** (`b`) starts only after the owner merges the
design step. A design step may be split into several issues if the owner wants
(e.g. one per component group). See `instructions.md` §8 and `design.md` §12.

---

## Phase 0 — Planning & workflow

**Goal:** agree on what we're building and how agents work.

- Planning docs (`docs/`) — issue #1, PR #2 (merged)
- `instructions.md`, `chestlyace-workflow` skill, this phase plan — issue #3, PR #4 (merged)

**Done when:** both PRs are merged.

## Phase 1 — Project scaffold — issue #5, PR #6 (merged)

**Goal:** an empty Next.js app that builds, lints, and deploys.

- Next.js 16 (App Router) + TypeScript `strict`, pnpm 10, Node 24 (D16)
- Styling setup: Tailwind CSS v4 (D14), no tokens yet
- ESLint + Prettier, `typecheck` / `lint` / `format` / `build` scripts
- Folder skeleton from `architecture.md` §4 (only folders this phase needs)
- `.env.example` listing every variable from `architecture.md` §8, with no values
- CI: Vercel's build on every pull request (D17)
- Vercel project connected; preview deploys working

**Done when:** a placeholder page deploys on a Vercel preview URL and its Vercel
build is green.
**Refs:** `architecture.md` §2, §4, §8, §9.

## Phase 2 — Multi-tenant routing — issue #7, PR #8 (merged)

**Goal:** one app answers as three sites depending on the host.

- `lib/sites.ts` with the three sites and URL helpers
- `proxy.ts` rewriting to `app/sites/<site>/` (D19); unknown hosts → main
- `/api/*` and `/admin/*` return 404 on creatives and blog hosts
- Placeholder root layout + page + 404 for each site, each with its own metadata
- `*.localhost` local dev; `?site=` override on preview deployments only,
  remembered in a cookie (D21)
- Tests for host → site resolution and routing decisions, with Vitest (D20)

**Done when:** `localhost:3000`, `creatives.localhost:3000`, and
`blog.localhost:3000` each show their own placeholder, locally and on preview.
**Refs:** `architecture.md` §3, §4.

## Phase 3 — Design system & shared layout — issue #9, PR #10 (merged)

**Goal:** the visual foundation every page is built from. Its visual values are
a placeholder baseline (D30); the design steps of later phases replace them.

- Colour tokens for light and dark (`design.md` §2), main-site accent (§4)
- Fonts via `next/font` (§3, D22), type scale
- Radius, spacing, shadow rules (§5)
- Icon setup: Lucide (§6, D24)
- Theme: system / light / dark, no flash, cookie shared across subdomains (§7)
- Shared components: `Container`, `Button`, `SectionHeading`, `Tag`,
  `StatusPill` (open state, D29), `ThemeToggle`, `SiteHeader`, `SiteFooter` (§9)
- Header and footer on all three placeholder sites, with cross-site links —
  structure only (D26); preview links stay on the preview (D28)
- `/design-system` showcase page, previews only (D27)

**Done when:** the shared components render correctly in both themes at phone
and desktop widths, on all three hosts, and the theme carries across hosts.
**Refs:** `design.md`, `ia-content.md` §3.

## Phase 4 — Database — issue #13, PR #14 (merged)

**Goal:** the main site's data layer, empty but ready.

- Prisma Postgres via the Vercel Marketplace (D31): one database for
  Production, one for Preview + Development — provisioned by the owner
- Drizzle schema for all tables in `content-schema.md` §1, incl. `volunteering`
  (D33) and timestamps + `updated_at` trigger on every table (D34)
- Migrations and the commands to run them (`db:generate`, `db:migrate`)
- Typed query functions for the homepage (read only), over `pg` (D32)
- Dev-only seed script using the old site's data, adapted to the new schema
- Tests against PGlite (D35)

**Done when:** migrations run cleanly on a fresh database and the seed loads.
**Refs:** `content-schema.md` §1, §6; `architecture.md` §5.

## Phase 5 — Main site homepage

**Goal:** the full public homepage, reading from the database.

**5a — Design (docs only).** Specs for every component the homepage uses —
including the shared header, footer, buttons, links, and cards — then every
section, from the owner's references. Tools the owner names (e.g. Framer Motion)
are recorded here. Split into four PRs (owner, 2026-10-06):

| Step | Covers | Status |
|---|---|---|
| 5a.1 Foundations — issue #15 | Direction, colour, type, spacing, depth, icons, theming, motion (`design.md` §1–§8) | Done (PR #18) |
| 5a.2 Core components — issue #19 | Buttons, links, tags, header/nav, footer (`design.md` §13.1–13.9) | Done (PR #20) |
| 5a.3 Content components — issue #21 | Project card, service card, timeline item, contact tiles, form fields, FAQ, certification item (`design.md` §13.10–13.17) | Done (PR #22) |
| 5a.4 Sections — issue #23 | Every homepage section and the project detail page (`design.md` §14) | Done (PR #24) |

Design skills (D36) were installed beforehand (issue #16, PR #17).

**5b — Build**, after 5a is merged. Split into six PRs (owner, 2026-10-06):

| Step | Covers | Status |
|---|---|---|
| 5b.1 Foundations + core components — issue #25 | Packages (`motion`, `gsap`, `lenis`); tokens and fonts; smooth scroll; button, icon button, text link, tag, status pill, skip link, section heading; header capsule + Sites menu; giant-wordmark footer; `/design-system` (`design.md` §1–§8, §13.1–13.9, §14.0) | Done (PR #26) |
| 5b.2 Data layer — issue #27 | Certifications table; `problem`, `approach`, `outcome`, `gallery_urls` on `projects`; `profile.headline_words`; migrations; seed (Q4, Q6, Q7, Q9, certifications); queries (project by slug, next project); footer link mapper; cached reads with the `portfolio` tag; tests. Pages and layouts are wired to the data from 5b.3 | Done (PR #28) |
| 5b.3 Hero — issue #29 | `design.md` §14.1 with all its motion and the WebGL grid; installs `ogl`, `devicon`, `simple-icons`, `react-iconly`; the homepage and the footer now read the database | Done (PR #30) |
| 5b.4 About · Skills · Services · Projects — issue #31 | §13.10–13.12, §13.17, §14.2–14.5, including the project ripple; the Devicon sync script; page wiring (numbers and bands follow the sections shown); seed placeholders for services and About | Done (PR #32) |
| 5b.5 Experience · Volunteering · Contact · FAQ — issue #33 | §13.13–13.16, §14.6–14.9; the contact route (Resend email; honeypot, minimum time and per-IP limit), WhatsApp QR (`qrcode`), logo images in `public/logos/` | Done (PR #34) |
| 5b.6 Project page — issue #35 | §14.10, including the card → page morph (and back); `/projects/[slug]` for every published project | Done (PR #36) |

Also part of 5b, in the PR that needs it:

- Wiring the pages and the footer to the data (from 5b.3, once both databases are migrated)
- Contact form behaviour per Q10 (5b.5)
- Copy edits from `ia-content.md` §7 using the owner's wording. Until it arrives,
  placeholder copy lives in one marked file, `content/copy.ts` (D63)
- Each PR installs only the packages it uses (D24). `@rive-app/react-canvas` (D39)
  is not installed unless a section spec calls for it; none does yet

**Done when:** the homepage matches `ia-content.md` §2 with seeded data, in both
themes and at all widths, and passes the accessibility checklist (`design.md` §10).
**Refs:** `ia-content.md` §2, §7; `design.md` §8–10.
This phase is large. Splitting it into sub-issues is an option for the owner.

## Phase 6 — Admin panel

**Goal:** the owner can edit all main-site content without SQL.

**6a — Design (docs only) — issue #37.** Specs for the admin's components and
screens (`design.md` §13.18–13.26, §14.11), the owner's answers to Q14, Q15 and
Q21 (decisions D71, D72), and the doc changes that follow from the admin moving to
`admin.chestlyace.me`.

**6b — Build**, after 6a is merged. Split into four PRs (owner, 2026-10-06):

| Step | Covers | Status |
|---|---|---|
| 6b.1 Host, login, shell — issue #39 | The `admin` host and per-host API routing; login/logout, session cookie, rate limit; the shell, dashboard and admin 404; `pnpm admin:hash` | Done (PR #40) |
| 6b.2 API and simple resources — issue #41 | `/api/admin/*` with Zod; the list, editor, switch, field, dialog, toast and save-bar components; skills, services, certifications, socials, FAQ; revalidation | Done (PR #42) |
| 6b.3 Projects, experience, volunteering, profile — issue #43 | The remaining resources, with the slug and gallery fields, the Experience tabs, and the profile editor | Done (PR #44) |
| 6b.4 Uploads — issue #45 | Cloudinary signature route and the upload field wired into every image and file field | Done (PR #46) |

The whole of 6b covers:

- The `admin` host: site key, `lib/sites.ts` and `proxy.ts` routing (API routes
  per host), its own root layout, `noindex`
- Login/logout, session cookie, rate limiting (per Q15)
- Admin API for every resource (`content-schema.md` §2), Zod-validated
- Admin UI: list, create, edit, delete, reorder, publish toggle
- Uploads per Q14 (`content-schema.md` §3)
- Revalidation of the homepage after each write

**Done when:** every homepage section can be edited from the admin and the change
shows on the public page.
**Refs:** `architecture.md` §6; `content-schema.md` §2, §3; `design.md` §9 (Admin).

## Phase 7 — SEO & redirects

**Goal:** search engines keep finding the site after the move.

- Per-site metadata, canonical URLs, Open Graph/Twitter tags
- JSON-LD: `Person`, `WebSite`, `FAQPage`
- Per-host `sitemap.xml` and `robots.txt`
- Redirects for old URLs (`ia-content.md` §6); `/resume.pdf` route
- Favicons and static files moved per `ia-content.md` §5

Split into two PRs (owner, 2026-10-07):

| Step | Covers | Status |
|---|---|---|
| 7.1 Metadata, structured data, sitemap, robots — issue #47 | Per-site metadata, canonical and Open Graph/Twitter tags; JSON-LD; per-host `sitemap.xml` and `robots.txt`; the `SITE_INDEXING` switch; `public/og/main.webp` | Done (PR #48) |
| 7.2 Redirects and static files — issue #49 | Old-URL redirects (308), `www` → apex, `/resume.pdf`, favicons, the `#work` / `#journey` anchors | Done (PR #50) |

**Done when:** every old URL redirects correctly and the structured data validates.
**Refs:** `ia-content.md` §4–6.

## Phase 8 — Main site launch

**Goal:** chestlyace.me runs on the new app with real data.

- One-off migration script: live EC2 database → new schema (`content-schema.md` §6)
- Load into Prisma Postgres; move files referenced by bare filenames
- Analytics per Q17
- Domains on Vercel; DNS cutover; old server shutdown plan (Q20)

Split into PRs (owner, 2026-10-07; Q17 and Q20 answered; 8.4 added for the launch decisions):

| Step | Covers | Status |
|---|---|---|
| 8.1 Migration from the old live database — issue #51 | `pnpm migrate:old` (dry run by default, `--write` to load), tests, the runbook `docs/migration.md` | Done (PR #52) |
| 8.2 Analytics — issue #53 | Vercel Web Analytics on the public sites (not the admin) | Done (PR #54) |
| 8.3 Launch runbook — issue #55 | Per-site `SITE_INDEXING`; `docs/launch.md`: accounts, environment variables, preview checks, DNS and Vercel domains for main + admin, verification, the 14-day grace period and shutdown of the old EC2 site | Done (PR #56) |
| 8.4a Placeholder design and launch decisions — issue #57 | Docs only: `design.md` §14.12 (the coming-soon page for creatives and blog), `docs/launch.md` (creatives and blog at cutover and indexed; `hello@chestlyace.me` on Zoho Mail), D81, Q23 | Done (PR #58) |
| 8.4b Placeholder pages — issue #59 | Build §14.12: the `ComingSoon` page on creatives (`/` and `/services`) and blog | Done (PR #60) |

**Done when:** chestlyace.me is served by Vercel with the owner's real
content, and the owner has checked it. (The cutover itself is the owner's,
following `docs/launch.md`.)
**Refs:** `architecture.md` §9, §10.

## Phase 9 — Blog

**Goal:** blog.chestlyace.me: posts written in the admin without typing
markdown, with rich interactive blocks, dev.to import/export, and readers'
likes, comments and sharing (D82–D85).

**9a — Design (docs only) — issue #61.** Specs for the blog's components and
pages (`design.md` §13.27–13.50, §14.13–14.19), the custom markdown
(`docs/blog-markdown.md`), the database model (`content-schema.md` §4), the blog
accent (Q12) and the decisions D82–D85 (Q16). Revised on 2026-10-07 after the
owner's references (linear.app/blog, dev.to, two yokwejuste.me posts).

**9b — Build**, after 9a is merged, in separate PRs (owner, 2026-10-07), each
reviewed and merged before the next:

| Step | Covers | Status |
|---|---|---|
| 9a Design | The specs above | Done (PR #62) |
| 9b.1 Database and public blog | `blog_*` tables and migration; the markdown renderer (CommonMark + GFM, Shiki, heading ids, the plain blocks: callout, image, code); blog home, post page, tags, RSS, sitemap, `BlogPosting` JSON-LD, header/footer, the coming-soon fallback; a sample post by seed | Done (PR #64) |
| 9b.2 Rich blocks | Steps, compare, file tree, typewriter, code group, diff, terminal, flow canvas, quiz: parsers, server dispatcher, client components, the sample post showing each | Done (PR #66) |
| 9b.3a Admin: posts, editor core, publishing | The Blog group in the admin: posts list and API, post details, the block list (drag, move, insert menu, `/`), forms for the text and media blocks, Raw markdown, preview, Markdown tab, autosave, publish, cover and image uploads | Done (PR #68) |
| 9b.3b Admin: interactive block forms | Forms for code group, diff (adds the `diff` package), terminal, typewriter, file tree, steps, compare and quiz | Done (PR #70) |
| 9b.3c Admin: flow canvas editor | The flow-canvas editor | Done (PR #72) |
| 9b.4 DEV import and export | Import dialog, "Publish to DEV", the conversions of `docs/blog-markdown.md` §3–§4 | Done (PR #74) |
| 9b.5a Likes and share | The reaction bar: likes without an account (a hashed cookie, `blog_likes`, the blog API, a rate limit) and share (the system sheet or a menu) | Done (PR #76) |
| 9b.5b Readers: sign-in and comments | Better Auth with GitHub and Google, comments (composer, replies, likes on comments, reports, delete, the owner's email), the signed-in chip, the privacy page | Done (PR #78) |
| 9b.5c Comment moderation | The Comments screen in the admin: hide, show, delete, ban a reader, mark the author's account | Done (PR #80) |
| 9b.6a Agent sessions: upload | The session file parser, the redaction rules, the `agent_sessions` table, upload, and the editor's Agent session form (turn picker, redaction review) | Done (PR #82) |
| 9b.6b Agent sessions: replay | The public replay block and the markdown `session` block | Done (PR #84) |
| 9b.7 Newsletter | The signup box, double opt-in, the confirmation page | Done (PR #86) |

**Dependencies 9b adds** (named here so merging 9a approves them, D82–D85; each
is installed in the step that first needs it): `unified`, `remark-parse`,
`remark-gfm`, `remark-rehype`, `rehype-slug` and `hast-util-to-jsx-runtime` (the
markdown renderer, 9b.1); `shiki` and `@shikijs/rehype` (highlighting, 9b.1);
`diff` (the editor's before/after view, so 9b.3b: the Diff block itself reads the
`+`/`-` lines the author marked and needs no package); `better-auth` (reader sign-in,
9b.5). No editor, canvas or diagram library: the block editor, flow canvas and
replay are built from what the project already uses (Motion, GSAP, Lucide, Simple
Icons). Newsletter and DEV use `fetch`, as the contact form does.

**New environment variables, and what the owner sets up** (each step's PR says
when): `BETTER_AUTH_SECRET`, `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` (a GitHub
OAuth app with its callback on the blog host) and `GOOGLE_CLIENT_ID` /
`GOOGLE_CLIENT_SECRET` (a Google OAuth client) for 9b.5; `DEVTO_API_KEY` for 9b.4;
`RESEND_AUDIENCE_ID` and `NEWSLETTER_SECRET` for 9b.7.

**Done when:** a post written in the editor — with a steps block, a terminal, a
quiz and an agent session — publishes, renders in both themes, appears in RSS and
can be liked, commented on and shared; a DEV article imports and a post exports.

## Phase 10 — Creatives site

**Goal:** creatives.chestlyace.me with design and photography work.

**10a — Design (docs only).** Specs for the creatives site's components (masonry
gallery, tile, filters, event tile, lightbox, details and credits, the home page's
animation pieces, contact block) and pages (home, Graphic design, Photography and
its event pages, Services, admin screens), plus its accent colour (Q12). Decisions:
D86, D87.

**10b — Build**, after 10a is merged (split further, with the owner's agreement, as
the blog's 9b was):

- The creatives tables and their admin screens (D86, `content-schema.md` §5), with
  images on Cloudinary and revalidation of the creatives pages
- Gallery with filters, lightbox and piece pages; photography events and event pages;
  the services page; the home page and its animations; the contact block
- Import of the old design/event entries and service copy
- Accent colour (Q12), SEO, redirects from the old design/photography pages

| Step | Content | Status |
|---|---|---|
| 10b.1 Tables and admin API | The creatives tables, their admin API, the upload folder and the cache tag | Done (PR #90) |
| 10b.2 Admin screens | The Creatives group: design pieces, events, services and questions, settings | Done (PR #92) |
| 10b.3 Graphic design | The gallery, tiles, filters, lightbox, header and footer, contact block, the orange accent | Done (PR #94) |
| 10b.4 Photography | The events page and the event pages | Done (PR #96) |
| 10b.5 Services and launch work | The services page, the import of the old entries, SEO and redirects | Done (PR #98) |
| 10b.6 Home: the doodle hero | The full-screen doodle scene and the hero | Done (PR #100) |
| 10b.7 Home: the rest | The marquee, the portals, the pinned strip, the services teaser | Done (PR #102) |

**Done when:** content published in the admin appears on the site without a deploy.

**10c — Launch prep.** `docs/launch.md` for the creatives host and an end-to-end
check. Done (PR #104).

---

## Footer particle wordmark (owner request, 2026-10-10; D88)

**Goal:** the footer's big "CHESTLY ACE" drawn as WebGL particles that react to the
pointer and morph through code, design and photography forms and words
(`design.md` §13.61), on all three sites.

| Step | Content | Status |
|---|---|---|
| F.1 Design | The spec (§13.61, §13.8) and D88; docs only | Done (PR #106) |
| F.2 Build | The particle wordmark in the shared footer, with its tests and fallbacks | In review (issue #107) |

---

## Phase 11 — Languages (English and French)

**Goal:** all three sites in English and French, with the content editable in both
languages in the admin (D89). Everything is in [`i18n.md`](./i18n.md).

**11a — Design (docs only).** `i18n.md`, `design.md` §13.62–13.63, D89, these rows.

**11b — Build**, after 11a is merged, in six steps (the switcher and the search-engine
tags last, so no half-French site is linked):

| Step | Content | Status |
|---|---|---|
| 11b.1 Foundation | `[lang]` routing, `proxy.ts`, `lib/i18n`, the dictionaries scaffold, the localize helper | Done (PR #112) |
| 11b.2 Main site text | The main site's code-held text in French | Done (PR #114) |
| 11b.3 Content in the database | The `translations` column, schemas, localized reads, the admin's EN \| FR editors | Done (PR #116) |
| 11b.4 Blog | French posts, feed, newsletter and its emails, privacy page | Done (PR #118) |
| 11b.5 Creatives | The creatives pages, settings, seeds and wordmark words in French | Done (PR #120) |
| 11b.6 Switcher and search engines | The switcher, suggestion, hreflang, sitemaps, `launch.md`, an end-to-end check | Done (PR #124) |

**Done when:** every page of the three sites reads in French, content translated in
the admin appears without a deploy, and English is unchanged.

---

## Phase 12 — Loading states and not-found pages

**Goal:** no spinners and no bare 404s (D91). The brand mark draws itself while
something loads, content areas show skeletons shaped like what is coming, small waits
have small states, and the not-found and error pages are real pages of each site.
Specs: `design.md` §13.64–13.67.

**12a — Design (docs only).** §13.64–13.67, D91, these rows (done in the same docs PR as
13a).

**12b — Build**, four steps, delivered without waiting for merges (D90), each its own
issue and stacked pull request:

| Step | Content | Status |
|---|---|---|
| 12b.1 Brand loader and navigation | The loader component (three sizes, reduced motion), the top bar and the 400ms overlay on the three public sites, `loading.tsx` shells | Done (PR #126) |
| 12b.2 Skeletons | The skeletons of §13.65 and a `loading.tsx` per route, comments' skeleton, the shimmer | Done (PR #128) |
| 12b.3 Inline and admin states | `Button loading`, comments/likes/forms, uploads, the lightbox image, the admin's loading (`md` loader, list skeletons) | Done (PR #130) |
| 12b.4 Not-found and error pages | The four 404 pages (three public, one plain admin), `error.tsx` and `global-error.tsx`, English and French | Done (PR #132) |

**Done when:** no spinner remains, every route shows something shaped like itself at once
and the brand loader only after 400ms, and every unknown address shows its site's page
with the right status code.

---

## Phase 13 — MCP server

**Goal:** an agent can do everything the owner can in the admin (D92). Everything is in
[`mcp.md`](./mcp.md).

**13a — Design (docs only).** `mcp.md`, D92, these rows.

**13b — Build**, six steps, delivered without waiting for merges (D90):

| Step | Content | Status |
|---|---|---|
| 13b.1 Tokens, auth, activity | Migration 0012, token create/verify/revoke, the rate limiter, the activity log, **Settings → Agent access** and Activity screens | Done (PR #134) |
| 13b.2 Server, general and media tools | `@modelcontextprotocol/sdk`, `/mcp` on the admin host, `whoami`, `list_resources`, `get_guide`, uploads | Done (PR #136) |
| 13b.3 Blog tools | Posts (with French), validation, publish, duplicate, delete, comments moderation | Done (PR #138) |
| 13b.4 Portfolio tools | Projects, skills, experience, volunteering, certifications, services, FAQ, socials, profile | Done (PR #140) |
| 13b.5 Creatives and settings tools | Pieces, events, creative services and FAQ, the two settings | Done (PR #166) |
| 13b.6 Docs and end-to-end | `launch.md` section, prompts and resources, an end-to-end run with the SDK client | Done (PR #167) |

**Done when:** an MCP client with a token can write and publish a blog post with a
picture, add a project and a creatives piece, and the sites show them; a token without a
scope is refused; a revoked token stops working; every call is in the Activity screen.

---

## Phase 14 — Community site (owner request, 2026-12-26; D98)

**Goal:** a fourth public site at `community.chestlyace.me` for the tech events the owner
showed up for, each one a badge, and the admin screens to add them from a phone.
Specs: `design.md` §13.76–13.88 and §14.29–14.32, `content-schema.md` §5a.

**14a — Design (docs only).** The specs, D98, these rows, and the status of earlier
steps corrected.

**14b — Build**, one issue and one pull request per step, **each started only after the
owner has merged the one before** (`instructions.md` §1, §5):

| Step | Content | Status |
|---|---|---|
| 14b.1 Data | Migration 0019, the schemas and every rule of §5a, the admin API for events and settings, `lib/community` (the public type, dates, story screens, video links), the `community` cache tag, the upload use with hidden data stripped, tests | Done (PR #204) |
| 14b.2 Admin | Community → Events (list, editor with the live badge, focus point, Creatives picker, French fields, preview route) and Community → Settings, checked on a phone. The preview shows the content plainly until 14b.4 brings the real screens | Done (PR #206) |
| 14b.3 The site and its home | The host, layout, header, footer, fonts and tokens; the rack, the badge in hand, camera focus, marquee, wall and invitation; the Caddy file. "Step inside" opens a plain event page until 14b.4. Then the owner adds the domain record (`hosting.md` §7a) | Done (PR #208) |
| 14b.4 The event page | The shutter, photo, quote, video, story and person screens, the contact sheet, the end screen; the admin's preview uses them, and the editor links to a published event ("See it on the site") | Done (PR #212) |
| **T.3** | Translate in every other editor ("AI translation" below), as its own issue and pull request | Done (PR #214) |
| 14b.5 The rest | Translate from English in the Community editors, the French read through, titles, share pictures, structured data, sitemap and hreflang, loading, not-found and error pages, the agent tools, the link from Volunteering, `COMMUNITY_PUBLIC` on (menus and search engines), `launch.md` §8c checked | Done (PR #216) |

After it: issue #176 (event images ready in every size), whose code never reached `main`,
as a small pull request that covers Community's pictures too (owner, 2026-12-26). Done
(PR #217).

**14c — Closer to the mockup** (owner, 2026-12-27, after comparing the live site with it),
one issue and one pull request per step, each started after the one before it is merged:

| Step | Covers | Status |
|---|---|---|
| 14c.1 The home page | Badges that swing in, the title and intro on one line, the camera's looser rule and larger brackets, a sharp badge in the hand, a fuller wall, the photo that follows the mouse | Done (PR #221) |
| 14c.2 The photo screens | Brackets sized for each picture, a slider for that size in the admin and in the agent tools, larger long headings | Done (PR #223) |
| 14c.3 Black and yellow, photos in grey until in focus | Greens become black and yellows stay; photos in grey that turn to colour in the brackets, on an event's screens, on the wall and on the contact sheet; new share pictures (D99) | Done (PR #227) |
| 14c.4 Framing the faces | Up to three chosen faces of a picture on the wall, brackets no badge hides, a row of faces above the title on a phone, larger brackets, a view apart from the focus point, still brackets with reduced motion | Done (PR #229) |
| 14c.5 How I took part | A ribbon under the badge (Volunteer, Attendee, Ambassador, Speaker, Organiser) with its own French, on the rack, in the hand, on an event's first screen, in the admin and in the agent tools (D100) | Done (PR #231) |
| 14c.6 The certificates | One certificate per event, covered in the browser before it is uploaded: a seal on the badge, a tab in the hand, its own screen, a line on the home page and a large view to read it (D100) | Done (PR #233) |

**Every step:** no real event, name or photo in the code, seeds, tests or docs. The owner
adds them in the admin.

**Done when:** the owner has added an event from a phone, with and without pictures and
with an uncertain date; a person who has not agreed is nowhere on the public site, proven
by tests on the server's output; the home is under 600 KB on a phone; everything works by
keyboard and with reduced motion, at 360px and on a short landscape phone; and the site is
in the Sites menu in English and French.

---

## Phase 15 — Draft with AI (owner request, 2026-12-28; D101)

**Goal:** the owner gives a Community event an album and a few sentences, and gets a first
version to correct: pictures chosen and centred on the faces, words written, the story
marked. Specs: `design.md` §13.89, §14.18, §14.31, §14.32; `content-schema.md` §5b;
`architecture.md` §2, §4, §8; `hosting.md` §4d; `launch.md` §8d.

One issue and one pull request per step, **each started only after the owner has merged the
one before**:

| Step | Content | Status |
|---|---|---|
| 15a Design | The specs, the rules, the AWS checklist, D101, this plan; Phase 14 closed. Docs only | Done (PR #235) |
| 15b.1 Faces | `@aws-sdk/client-rekognition`, `lib/rekognition.ts`, the focus function, the `faces` route, "Centre on faces" in the event editor and for the opening photo, the privacy page's section and its corrected line in both languages, Community's footer link, `.env.example`, tests | Done (PR #237) |
| 15b.2 The drafting on the server | `lib/bedrock.ts` sends pictures (Translate unchanged), the instruction, the `draft` route, every check of §5b, the migration (`community_draft_runs`), the daily limit, the log, tests | Done (PR #239) |
| 15b.3 The button | The panel with every state of §13.89, Undo, Draft again, Not picked, Please check; checked at 360px and on a laptop, light and dark, by keyboard; tests | In review (issue #240) |

**Every step:** no real event, name or photo in the code, seeds, tests or docs, and no call
to AWS in the tests. The owner's first press on the server is the test of the permissions.

**Done when:** on an event with an album and a few sentences, one press fills the pictures,
their focus points and words, and the story, all marked and unsaved; Undo puts back what was
there; each rule of §5b holds against an answer that tries to break it; and with no AWS
set-up, or when AWS fails, the editor works exactly as before.

---

## Shareable blog drafts (owner request, 2026-11-18; D93)

**Goal:** the owner shares a blog draft through a private link without publishing it,
and whoever opens it can send private feedback that the owner reads in the admin
(`design.md` §13.68–13.71, §14.27; `content-schema.md` §4; `mcp.md` §5).

| Step | Content | Status |
|---|---|---|
| S.1 Design | The specs, the schema, the route, the MCP tools and D93; docs only | Done (PR #161) |
| S.2 Share links and the shared page | Migration (`share_token`, `share_created_at`), create / renew / turn off in the admin API, the Share dialog, `/drafts/[token]` and `/fr/drafts/[token]` with the draft banner, the 307 after publishing, the no-index and no-cache headers, `drafts` as a reserved slug, tests | Done (PR #163) |
| S.3 Feedback | Migration (`blog_draft_feedback`), the feedback form and its API with the contact form's spam protection, the owner's email, the Feedback tab and the Posts list marks, the privacy page line, the French copy, tests | Done (PR #165) |
| S.4 MCP tools | `blog_post_share`, `blog_post_unshare`, `blog_draft_feedback_*`, after Phase 13's blog tools, with tests | Done (PR #169) |

**Decided** (owner, 2026-11-18, on PR #161): the proposals in the specs stand as written
(one link per draft, a name and the text only, 300 words and 10 sends an hour, an email
per feedback, chat previews on, the token stored as it is, placeholder wording).

**Order and review** (owner, 2026-11-18): S.2 and S.3 first, then Phase 13's 13b.5 and
13b.6, then S.4; one issue and one pull request per step, **stacked** as D90 describes,
without waiting for a merge in between; the owner reviews and merges them in order at
the end.

**Done when:** a draft's link opens the draft with its banner for someone not signed
in; feedback sent there appears in the editor's Feedback tab and by email; a turned-off
or renewed link answers 404; a published post's link goes to the post; the page is
never indexed or listed; the public blog never shows a draft.

## Automatic cover images (owner request, 2026-11-29; D95)

**Goal:** every blog post and main-site project gets a cover image and a share card
with no design work: abstract AI artwork in one house style (Stable Image Ultra on
Stability AI's API, D96) and a code-drawn 1200×630 card in one of three templates for link
previews (`design.md` §13.72–13.74; `content-schema.md` §3a; `architecture.md` §8;
`hosting.md` §4b).

| Step | Content | Status |
|---|---|---|
| C.1 Design | The specs, the schema, the environment variables, the Bedrock runbook and D95; docs only | Done (PR #181) |
| C.2 Share card | Migration (`card_template` on `blog_posts` and `projects`), the three templates with the code-drawn field, the fonts and grain files, the `og.png` routes in English and French, the pages' `og:image` and `summary_large_image`, the Card template control with its preview in the editor and the project form, tests | Done (PR #185) |
| C.3 Artwork | Migration (`cover_generated`, `image_generated`, `cover_generations`), `lib/bedrock.ts` (SigV4 by hand), the style prompt, the server upload to Cloudinary, the cover generator (Generate, Keep, Regenerate, Discard and its states), automatic generation after publishing (also when publishing through MCP), the daily limit, the art layer in the share card, tests | Done (PR #187, brought to `main` by the PR that closes issue #186) |
| C.4 Provider switch | `lib/stability.ts` replaces `lib/bedrock.ts`: the same Stable Image Ultra request on Stability AI's own API, `STABILITY_API_KEY` instead of the four `BEDROCK_*` variables, the not-set-up copy, the key runbook (`hosting.md` §4b), tests; D96 | Done (PR #190) |
| C.5 The card as a cover | Migration (`cover_card` on `blog_posts`), the card drawn at 16:9, Use as cover in the blog editor, the post list, the post page and shared drafts, structured data and the DEV export, tests; D106 | Done (PR #253) |
| C.6 Lighter link previews | The pages' `og:image` through `next/image`, `/api/cards`, tests; D107 | In review (issue #254) |

**Order and review** (owner, 2026-11-29): one issue and one pull request per step,
**stacked** as D90 describes, without waiting for a merge in between; the owner
reviews and merges them in order at the end.

**Done when:** a published post or project with no image gets generated art without
any action; Generate, Regenerate, Keep and Discard work in the editor and the project
form; sharing a post's or project's link shows its card in the chosen template, in
English or French; with no Stability key, or when generation fails, posts still publish
and cards still draw with the plain field.

## Calculator block and phone tables (owner request, 2026-12-30; D103)

**Goal:** a post can hold a price calculator, and tables read well on a phone
(`blog-markdown.md` §2; `design.md` §13.29, §13.39, §13.90).

| Step | Content | Status |
|---|---|---|
| Calculator and tables | The `calculator` block (parser, sums, component, admin form, French, DEV export, the MCP guide through `blog-markdown.md`), the narrow layout of plain tables and compare blocks, the sample post showing both, tests; D103 | In review (issue #244) |

**Done when:** a post with a `calculator` block shows it in both themes and both
languages, its form writes it back unchanged, and no table in a post needs a sideways
scroll at 360px.

## Gallery race and gallery entrance (owner request, 2026-12-31; D108)

**Goal:** a post can show, by a race between two phones, why the event galleries open fast,
and a gallery picture is seen as soon as it is on the screen (`blog-markdown.md` §2;
`design.md` §13.51, §13.94).

| Step | Content | Status |
|---|---|---|
| Race and entrance | The `race` block (parser, sums, component, admin form, French, DEV export, the MCP guide through `blog-markdown.md`), the sample post showing it, the entrance of the four picture galleries, tests; D108 | In review (issue #256) |

**Done when:** a post with a `race` block shows it in both languages, its form writes it
back unchanged, and no gallery picture is invisible once it is on the screen.

## Darkroom (owner request, 2026-12-30; D104)

**Goal:** people send the owner anonymous messages from a link in a WhatsApp status, and the
answers can go back to one (`design.md` §13.91–13.93, §14.33–14.34; `content-schema.md` §5c).

| Step | Content | Status |
|---|---|---|
| Darkroom | The host, two tables, the page and each answer's own address in English and French, the admin's screens, the status picture and the preview cards, tests, the runbook; D104 | Done (PR #249). Answers without photos, D105: in review (issue #250) |

**Done when:** a message sent from a phone reaches the admin, its answer hangs on the page
when the owner says so, and its picture and link can be posted to a status.

## AI translation (owner request, 2026-12-13; D97)

**Goal:** the French of blog posts and of every other entry translated by hand in the
admin is drafted by AI at the press of a button (Claude on Amazon Bedrock), and the
owner reads and corrects it before it is saved (`i18n.md` §14; `design.md` §13.75;
`content-schema.md` §2, §3b; `architecture.md` §8; `hosting.md` §4c).

| Step | Content | Status |
|---|---|---|
| T.1 Design | The specs, the route, the log table, the environment variables, the Bedrock runbook and D97; docs only | Done (PR #198) |
| T.2 Translation and the blog editor | The `@anthropic-ai/bedrock-sdk` dependency, `lib/bedrock.ts`, `lib/translate/` (the instruction with the voice and glossary, the request builder, the structure check of a post's blocks), the migration (`translation_runs`), the daily limit, `POST` and `GET /api/admin/translate`, the Translate button with all its states in the blog editor's French panel, `.env.example`, the IAM policy in `hosting.md` §4c (written from AWS's documentation; the owner's first press on the server is its test), tests | Done (PR #200) |
| T.3 Every other editor | The button, Translate again and the "AI draft" mark in the resource forms, the profile, the creatives' pieces and events (pictures and credits included) and the two settings screens; tests | Done (PR #214). Moved after 14b.4 (owner, 2026-12-26) |
| T.4 The endpoint and model open to the account | `lib/bedrock.ts` on `bedrock-runtime` with Claude Sonnet 4.6, for translation and Draft with AI; tests; the runbook corrected; D102 | In review (issue #242) |

Each step is its own issue and pull request, started after the owner merges the one
before it (`instructions.md` §1, §5).

**Decided** (owner, 2026-12-13): a button and the owner's review, nothing automatic;
Bedrock; the official SDK as a new dependency. **Proposed in the specs**
(`i18n.md` §14.10), accepted by merging T.1: the Bedrock package of the SDK, Claude
Opus 5.5, the instance's IAM role, 50 presses a day, what is left out for now.

**Done when:** on a post with English text only, Translate from English fills the
French title, description and text with every block intact, the owner saves and
switches the French version on, and the French blog shows it; the same button fills
a project's, a service's and an event's French; a field with French is never replaced
without Translate again; with no `BEDROCK_REGION`, or when the model fails, the
editors work exactly as today.
