# Information Architecture & Content

What exists on each site, in what order, and where every piece of content comes
from. Copy marked **carry over** is taken from the old site as-is (D12). Copy
marked **edit** has to change because it describes design or photography work,
which no longer belongs on the main site (D4).

## 1. Sitemap

### `chestlyace.me` — main

| Route | Purpose |
|---|---|
| `/` | Single-page portfolio, all sections below |
| — | The admin panel is no longer on this host: it lives at `admin.chestlyace.me` (D71, Q21) |
| `/resume.pdf` | Redirect to `profile.resume_url` so the link never changes |
| `/sitemap.xml`, `/robots.txt` | Generated |
| `/projects/[slug]` | Project detail pages — decided (Q11); spec in `design.md` §14.10 |

### `creatives.chestlyace.me`

| Route | Purpose |
|---|---|
| `/` | Animated showcase: hero, the two sections' entrances, selected work, services teaser (`design.md` §14.20) |
| `/design` | Graphic design: a filterable masonry gallery; a click opens a lightbox (`?piece=slug` opens it directly) (§14.21) |
| `/photography` | Photography: the events (§14.22) |
| `/photography/[slug]` | One event: story, selected pictures, details sidebar, credits, link to the full album (§14.23) |
| `/services` | Design & photography services (absorbs the old `graphic-design.html` and `photography.html`) |
| `/sitemap.xml`, `/robots.txt` | Generated |

Contact on the creatives site is a block at the bottom of every page (owner,
2026-10-08; `design.md` §13.60), reusing the WhatsApp/email pattern. Videography
is a later section (D87).

### `community.chestlyace.me` (D98)

| Route | Purpose |
|---|---|
| `/` | The badges, the wall, the certificates and the invitation (`design.md` §14.29) |
| `/events/[slug]` | One event: photos, video, story, people met, certificate (at `#certificate`) (§14.30) |
| `/sitemap.xml`, `/robots.txt` | Generated |

A French version of each under `/fr`. Drafts are previewed on the admin host only.

### `darkroom.chestlyace.me` (D104)

| Route | Purpose |
|---|---|
| `/` | Write an anonymous message; the answers on their line (`design.md` §14.33) |
| `/[code]` | One answer, then the place to write |
| `/robots.txt` | Generated; there is no sitemap, and every page is `noindex` |

A French version of each under `/fr`. In no menu: people reach it from a link the owner posts.

### `blog.chestlyace.me`

| Route | Purpose |
|---|---|
| `/` | Post list, newest first |
| `/[slug]` | Post |
| `/tags` | All tags with counts |
| `/tags/[tag]` | Posts with a tag |
| `/rss.xml` | RSS feed |
| `/privacy` | What the blog stores about readers (accounts, comments, likes, newsletter), and how photos from events are handled (D101) |
| `/newsletter/confirm` | Where the emailed confirmation link lands |
| `/drafts/[token]` | A shared draft (D93, `design.md` §14.27): private, never indexed or listed; a published post's link answers 307 to the post |
| `/sitemap.xml`, `/robots.txt` | Generated |

## 2. Main site — homepage sections

In page order. Every section has an `id` so the nav and external links can jump
to it.

### 2.1 Hero — `#top`

| Element | Source | Copy status |
|---|---|---|
| Status pill "Open to Remote Roles" | `profile.tagline` + `availability` | carry over |
| Name "Chestly Ace" | `profile.name` | carry over |
| Headline (was "Developer / Designer / & PHOTOGRAPHER") | `profile.headline`, split into two big lines ("SOFTWARE / ENGINEER"), plus a rotating outlined third line | **edit** — Q4 decided; rotating words are placeholders (`design.md` §14.1) |
| Intro line (was "Software developer, graphic designer, and photographer crafting modern digital experiences.") | `profile.about_quote` or new field | **edit** |
| SEO line "Amahndong Chestly, known professionally as Chestly Ace, builds…" | static | **edit** — drop "brand visuals and photography-driven" |
| CTAs: View Projects → `#projects`, Get In Touch → `#contact` | static | carry over ("View My Work" → "View Projects") |
| Phone, email, socials row | `profile`, `socials` | carry over |
| Portrait | `profile.hero_image_url` | carry over |

The old hero's floating icons included a camera — replaced by a software icon
(TypeScript, placeholder). The hero keeps the old design, with motion added
(`design.md` §14.1).

### 2.2 About — `#about`

| Element | Source | Copy status |
|---|---|---|
| Heading "ABOUT ME" | static | carry over |
| Quote "Blending logic with creativity to craft digital experiences that matter." | `profile.about_quote` | carry over (works for an engineer) |
| Body | `profile.about_body` | **edit** — currently "a multidisciplinary creator blending software development, graphic design, and photography". Q5 |
| Facts list (Based in / Role / Status) | `profile.location`, `headline`, `availability` | new — proposed in `design.md` §14.2 |
| Download resume button | `profile.resume_url` | carry over |

### 2.3 Skills — `#skills`

Was "My Arsenal" inside About; becomes its own section so it can be linked.

| Group | Source |
|---|---|
| Languages | `skills` where `category='language'` |
| Frameworks | `category='framework'` |
| Databases | `category='database'` (new group) |
| Cloud & DevOps | `category='cloud'` (new group) |
| Tools | `category='tool'` — minus creative tools (Q7) |
| Certifications (Q22) | New block under the skills groups (`design.md` §13.17, §14.3) |

### 2.4 Services — `#services`

Software services only (D9), followed by one fixed card pointing to the creatives
site. Proposed starting rows, built from the old Software Development service
and the old `software-development.html` page:

| Service | Items (carry over / adapted) |
|---|---|
| **Web Applications** | Full-stack web apps, dashboards, custom interfaces |
| **Websites & Landing Pages** | Business websites, landing pages, portfolio sites — fast, responsive, built to convert |
| **Backend & APIs** | API design and integration, databases, scalable backend architecture |
| **Mobile Apps** | Cross-platform apps (Flutter, React Native) |

Section intro (adapted from the old page): "I help businesses, founders, and teams
launch responsive websites and custom web applications, with attention to
performance, maintainable code, and clean delivery."

**Creatives card** (fixed component, the last card of the service stack —
`design.md` §13.12): "Looking for design or photography? → See my creative work at
creatives.chestlyace.me".

### 2.5 Projects — `#projects`

- Grid of `ProjectCard`s from `projects` (published, ordered; featured first).
- Each card opens its project page, `/projects/[slug]` (Q11).
- No tabs — design and events moved out (D8).
- Heading: "Projects" (old: "Work").

### 2.5a Latest writing — `#writing` (new, owner request 2026-11-28)

- The three newest published blog posts, newest first, each linking to the post on
  `blog.chestlyace.me` (`design.md` §14.28).
- An "All posts" button to the blog home.
- Heading: "Latest writing" (French "Derniers articles").
- Hidden automatically while the blog has no published post.

### 2.6 Experience — `#experience`

- Timeline from `journey` where `type IN ('work','education')`.
- Heading: "Experience" (old nav label "EXPERIENCE", section heading "Journey").
- Whether education is merged in the same timeline or shown as a sub-group:
  decided during build, default is one timeline with an "Education" badge.

### 2.7 Volunteering — `#volunteering` (new)

- Timeline from the `volunteering` table (D33), same `TimelineItem` component.
- Short intro line (new copy needed).
- No volunteering entries exist in the old data. Candidates: CEY2 Youth Church
  (Q6), plus anything new you add.
- Hidden automatically while it has no published entries.
- Stays beside the Community site (D98): ongoing roles here, single days there, with one
  link across (`design.md` §14.7).

### 2.8 Contact — `#contact`

| Element | Source | Copy status |
|---|---|---|
| Heading "Let's Work Together" | static | carry over |
| Intro "Have a project in mind? Let's create something extraordinary. Whether it's development, design, or photography." | static | **edit** — drop "design, or photography" |
| Email / Call tiles | `profile.email`, `profile.phone` | carry over — fix email mismatch (Q9) |
| Social links | `socials` with `main` in `show_on` | carry over |
| WhatsApp QR "Scan To Connect" | static image | carry over |
| Form: name, email, subject, message → WhatsApp | static | carry over; subjects become "General Inquiry", "Web Development Project", "Job Opportunity", "Collaboration" (Q10) |

### 2.9 FAQ — `#faq`

From `faqs`. Rendered as `FAQPage` JSON-LD. Starting content:

| Question | From |
|---|---|
| What kind of software development projects do you handle? | old homepage FAQ — carry over |
| Can clients hire you remotely? | old homepage FAQ — **edit** (drop "design, and digital content") |
| Can you build a portfolio website or business landing page? | old `software-development.html` — carry over |
| Do you also help with UI and presentation? | old `software-development.html` — carry over |
| Do you offer graphic design services…? / Are you available for photography…? | **move** to creatives site |

## 3. Navigation

### Header — main site

Owner's choice (Phase 5a.2): **key links + a Sites chip**, in a floating capsule
(`design.md` §13.6):

`About · Projects · Experience · Contact` · `Sites ▾` · theme toggle

The Sites chip opens a small menu with **Dev · Creatives · Blog** (D25), the
current site marked (`design.md` §13.7). Home is the brand link. Skills,
Services, Volunteering, and FAQ are not in the header; they are reached by
scrolling, and the active link follows the section in view.

On phones the capsule expands into the menu: the key links, then the three sites.

### Header — creatives and blog

Same capsule. Each site's own key links (creatives: `Work · Design · Photography ·
Services`; blog: `Posts · Tags`) are set in its design step; the Sites chip and theme toggle
stay.

The old header also showed a "chestlyace.me" globe link pointing at itself —
dropped; the Sites chip replaces it.

### Header and footer — Community

Its own (D98, `design.md` §14.29): brand, EN | FR and the Sites button, no key links and no
theme toggle; a footer without particles, with a **Privacy** link to the blog's `/privacy`
in the page's language (D101). Inside an event the header gives way to "Badges"
and the contact sheet. From step 14b.5 the Sites menu everywhere reads **Dev · Creatives ·
Community · Blog**.

### Footer — all sites

Owner's choice (Phase 5a.2): **giant wordmark footer** (`design.md` §13.8).

| Part | Content |
|---|---|
| Brand | Logo, "Chestly Ace" (D23), one-line description (old: "Crafting digital experiences with precision code and creative design…" — **edit** per site) |
| Sites | Dev, Creatives, Community, Blog |
| Connect | Socials filtered by `show_on` |
| Contact | Email, WhatsApp, Resume |
| Wordmark | Full-width "CHESTLY ACE" |
| Bottom bar | © year Chestly Ace · Back to top |

The old "Quick links" column is dropped: the header's key links cover it.
Phase 3 built the brand, Sites column, and © line. The description, socials,
contact links, and resume link arrive in Phase 5 (D26).

Dropped from the old footer: the newsletter "Subscribe" box (it wasn't wired to
anything; Q16 covers a blog newsletter), and the "Privacy Policy" / "Terms of
Service" links (they pointed nowhere; add real pages only if a form starts storing
data).

## 4. SEO

### Titles and descriptions

| Site | `<title>` | Description (draft) |
|---|---|---|
| main | Chestly Ace (Amahndong Chestly) — Software Engineer | Chestly Ace (Amahndong Chestly) is a software engineer building fast, reliable web applications, backends, and APIs. Open to remote roles. |
| creatives | Chestly Ace — Design & Photography | Graphic design, branding, and photography by Chestly Ace (Amahndong Chestly). |
| blog | Chestly Ace — Blog | Writing on software engineering, web development, and building things. |
| community | Chestly Ace — Community | Tech events Chestly Ace (Amahndong Chestly) showed up for, in photos, video and stories. |

Keep both name forms ("Chestly Ace" and "Amahndong Chestly") in titles,
descriptions, and JSON-LD — the old site deliberately targeted both.

### Structured data

- main: `Person` (name, alternateName, jobTitle "Software Engineer", sameAs →
  socials, url) + `WebSite` + `FAQPage`.
- creatives: `Person` (same `@id`) + `CreativeWork` per piece.
- blog: `Blog` + `BlogPosting` per post.
- community: `CollectionPage` on the home; per event a `WebPage` about an `Event` (name,
  and the start date and place only when they are known). People met and certificates are never in it.

Generated on the server from data. The old site generated JSON-LD in the browser
after load.

### Other

- Each site has its own canonical URLs, sitemap, and Open Graph image. Community's site
  image is its woven pattern and title (one per language), with no people in it, because it
  is in the public repository; an event uses its first picture, never its certificate.
- Generated OG images per project and post are decided (D95): the Share card,
  `design.md` §13.72. Creatives pieces keep the site image.

## 5. Static files

| File | New location |
|---|---|
| `favicon.ico`, `favicon-32x32.png`, `apple-touch-icon.png` | `app/` (Next.js metadata files) |
| Logo (`assets/img/69059dfc-….png`) | `public/brand/logo.png` |
| WhatsApp QR (`assets/img/wa_logo.jpeg`) | `public/brand/whatsapp-qr.jpeg` |
| `hero-optimized.webp` (OG image) | `public/og/main.webp` |
| `assets/og/graphic-design-og.webp`, `photography-og.webp` | `public/og/` for the creatives site |
| `resume.pdf` | Cloudinary (via admin) or `public/resume.pdf`; `/resume.pdf` route redirects to `profile.resume_url` |
| Google certification badges (`assets/certs/`, 7 PNGs + 10 SVGs) | Not referenced anywhere on the old site. Whether to add a Certifications section: Q22 |
| Journey logos (`digimark.jpeg`, `yibs.png`, …) | Cloudinary via admin; `journey.logo_url` updated |

## 6. Redirects from the old site

Old URLs are indexed. All redirects are permanent (308) and live in
`next.config.ts` / `proxy.ts`.

| Old URL | New URL |
|---|---|
| `chestlyace.me/software-development.html` | `chestlyace.me/#services` |
| `chestlyace.me/graphic-design.html` | `creatives.chestlyace.me/services` |
| `chestlyace.me/photography.html` | `creatives.chestlyace.me/services` |
| `chestlyace.me/admin/` and `/admin/index.html` | `admin.chestlyace.me` |
| `chestlyace.me/#work` | can't redirect (fragment); keep an empty `id="work"` anchor on Projects |
| `chestlyace.me/#journey` | same — keep `id="journey"` anchor on Experience |
| `www.chestlyace.me/*` | `chestlyace.me/*` |

## 7. Copy edit checklist

Everything that has to be rewritten before launch because it mentions design or
photography on the main site:

- [ ] Hero headline (Q4)
- [ ] Hero intro line and SEO line
- [ ] About body (Q5)
- [ ] Contact intro
- [ ] Contact form subjects (Q10)
- [ ] FAQ "remote" answer
- [ ] Footer description
- [ ] Page `<title>`, meta description, OG/Twitter text, JSON-LD `jobTitle`
- [ ] Volunteering intro (new)
