# Content Schema

Three content sources, one per site (decisions D3, D6, D7):

| Site | Source | Edited through |
|---|---|---|
| main | Postgres (Prisma Postgres, D31) | Admin panel at `admin.chestlyace.me` |
| blog | Postgres (posts, likes, comments, agent sessions; D83) | The admin's block editor; readers write comments |
| creatives | Headless CMS (TBD) | The CMS's own editor |
| community | Postgres (`community_events`, `community_settings`; §5a, D98) | Admin panel, Community |
| darkroom | Postgres (`darkroom_messages`, `darkroom_settings`; §5c, D104) | Admin panel, Darkroom; visitors write messages |

---

## 1. Main site — Postgres

The tables below are the target. SQL is shown for readability; the real
definitions live in `db/schema.ts` (Drizzle) and are applied with migrations.
**No file in this repo drops tables** — the old `neon_setup.sql` mixed schema,
seed data, and `DROP TABLE`, so re-running it wiped production.

Conventions for every table:

- `id` — `serial` primary key
- `created_at`, `updated_at` — `timestamptz NOT NULL DEFAULT now()` on **every**
  table (D34), not repeated in each definition below. The
  `set_updated_at()` trigger refreshes `updated_at` on every `UPDATE`.
- `order_index` — `integer`, ascending = shown first, wherever order matters
- `is_published` — `boolean default true`, so entries can be hidden without
  deleting them

### 1.1 `profile` (exactly one row)

```sql
CREATE TABLE profile (
  id              integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name            text NOT NULL,          -- 'Chestly Ace'
  legal_name      text,                   -- 'Amahndong Chestly' (SEO + JSON-LD)
  display_name    text,                   -- 'DEV.ACE' (logo wordmark)
  headline        text NOT NULL,          -- replaces title_1/2/3, see note
  tagline         text,                   -- 'Open to Remote Roles' status pill
  availability    text,                   -- 'open' | 'limited' | 'closed', drives pill colour
  hero_image_url  text,
  about_quote     text,
  about_body      text,                   -- replaces about_text_1/2; paragraphs split on blank lines
  resume_url      text,
  email           text NOT NULL,
  phone           text,
  whatsapp_number text,                   -- digits only, for wa.me links
  location        text,                   -- e.g. 'Yaoundé, Cameroon'
  headline_words  text[] NOT NULL DEFAULT '{}',  -- hero's rotating outlined line: 'Backend', 'Full-Stack', …
  updated_at      timestamptz NOT NULL DEFAULT now()
);
```

Changed from the old table:

- `id` is pinned to `1` by a check constraint instead of being hardcoded in the API.
- `title_1/2/3` (`Developer` / `Designer` / `PHOTOGRAPHER`) become one `headline`
  — the main site is software-only now. Wording: `open-questions.md` Q4.
- `about_text_1/2` become one `about_body`.
- New: `legal_name`, `availability`, `location`.
- New: `headline_words` — the words that rotate in the hero's outlined line
  (`design.md` §14.1; the component adds the "& "). Empty means the line is hidden.
  Seeded with placeholders until the owner supplies them.

### 1.2 `skills`

```sql
CREATE TABLE skills (
  id           serial PRIMARY KEY,
  name         text NOT NULL,
  category     text NOT NULL CHECK (category IN ('language','framework','tool','cloud','database')),
  icon_slug    text,          -- devicon slug, e.g. 'python', 'nextjs'
  icon_url     text,          -- only when no devicon exists (e.g. AWS)
  order_index  integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true
);
```

Changed: the old `icon` column held three different things — image URLs,
Font Awesome classes, and bare Tailwind colour classes (`'text-teal-400'` for
Canva). It is replaced by `icon_slug` / `icon_url`. Categories gain `cloud` and
`database` so Postgres/AWS stop being filed under "tool".

### 1.3 `services`

```sql
CREATE TABLE services (
  id           serial PRIMARY KEY,
  title        text NOT NULL,
  description  text NOT NULL,
  icon         text NOT NULL,     -- icon name from the site's icon set (design.md §6)
  items        text[] NOT NULL DEFAULT '{}',
  order_index  integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true
);
```

Software services only (D9). The "design & photography → creatives site" card
is **not** a row here; it is a fixed component so it can't be deleted by accident.

### 1.4 `projects` (was `works`)

```sql
CREATE TABLE projects (
  id                    serial PRIMARY KEY,
  slug                  text NOT NULL UNIQUE,
  title                 text NOT NULL,
  summary               text NOT NULL,          -- one or two sentences, for the card
  description           text,                   -- longer text, for a detail page if we add one
  image_url             text,
  tech_stack            text[] NOT NULL DEFAULT '{}',
  category_label        text,                   -- 'Full Stack', 'Mobile App', 'Backend'
  live_url              text,
  source_url            text,
  is_live_url_private   boolean NOT NULL DEFAULT false,
  is_source_url_private boolean NOT NULL DEFAULT false,
  is_featured           boolean NOT NULL DEFAULT false,
  problem               text,                   -- case study, for the project page
  approach              text,
  outcome               text,
  gallery_urls          text[] NOT NULL DEFAULT '{}',  -- extra screenshots, in order
  order_index           integer NOT NULL DEFAULT 0,
  is_published          boolean NOT NULL DEFAULT true,
  image_generated       boolean NOT NULL DEFAULT false,  -- image_url is generated art (D95)
  card_template         text NOT NULL DEFAULT 'field',   -- Share card: 'field' | 'pills' | 'light' (D95)
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);
```

Changed: renamed because it holds only software projects now (D8). Dropped
`type`, `highlights`, `design_tool`, `client_name` (design/event only). Added
`slug`, `summary`, `is_featured`. Placeholder links (`'#'`) become `NULL`.

The project page (`/projects/[slug]`, Q11, `design.md` §14.10) shows `problem`,
`approach`, and `outcome` as three sections and `gallery_urls` as a gallery. A
section with no text is hidden; when all three are empty the page shows
`description` instead. There is no `year` column (owner, 2026-10-06): the card's
label is just `category_label`.

### 1.5 `journey` (experience and education)

```sql
CREATE TABLE journey (
  id           serial PRIMARY KEY,
  type         text NOT NULL CHECK (type IN ('work','education')),
  role         text NOT NULL,
  organization text NOT NULL,        -- was 'company'
  location     text,
  start_date   date,                 -- for sorting/'Present' logic
  end_date     date,                 -- NULL = present
  dates_label  text,                 -- optional override, e.g. '2024 – Present'
  description  text,
  logo_url     text,
  link_url     text,                 -- organization website
  order_index  integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true
);
```

- Free-text `dates` is replaced by real dates plus an optional label, so "Present"
  and ordering stop depending on hand-typed strings.

### 1.5a `volunteering` (new)

```sql
CREATE TABLE volunteering (
  id           serial PRIMARY KEY,
  role         text NOT NULL,
  organization text NOT NULL,
  location     text,
  start_date   date,
  end_date     date,                 -- NULL = present
  dates_label  text,
  description  text,
  logo_url     text,
  link_url     text,
  order_index  integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true
);
```

- Its own table (Q19, D33), shown in its own section (D10). Same columns as
  `journey` without `type`, so the same timeline component renders both. Extra
  fields (cause, hours, photos) can be added here later without touching `journey`.

### 1.5b `certifications` (new)

```sql
CREATE TABLE certifications (
  id             serial PRIMARY KEY,
  name           text NOT NULL,          -- 'Introduction to Generative AI'
  issuer         text NOT NULL,          -- 'Google Cloud'
  issued_on      date,                   -- shown as the year when set
  badge_url      text,                   -- badge image
  credential_url text,                   -- 'Verify ↗' link; the tile is static without it
  order_index    integer NOT NULL DEFAULT 0,
  is_published   boolean NOT NULL DEFAULT true
);
```

Shown under Skills (Q22, `design.md` §13.17, §14.3). The dev seed has the seven
Google badges from the old repo's `assets/certs/`: names and issuers are read
from the badge images, the images are in `public/certs/`, and `issued_on` and
`credential_url` are empty because the images don't carry them.

### 1.6 `socials`

```sql
CREATE TABLE socials (
  id           serial PRIMARY KEY,
  platform     text NOT NULL,       -- 'GitHub', 'LinkedIn', …
  url          text NOT NULL,
  icon         text NOT NULL,       -- icon name from the site's icon set
  order_index  integer NOT NULL DEFAULT 0,
  show_on      text[] NOT NULL DEFAULT '{main,creatives,blog}'
);
```

New: `show_on` lets Instagram/TikTok appear on the creatives site but not the
main site (`open-questions.md` Q8).

### 1.7 `faqs` (new)

```sql
CREATE TABLE faqs (
  id           serial PRIMARY KEY,
  question     text NOT NULL,
  answer       text NOT NULL,
  order_index  integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true
);
```

The FAQ was hardcoded HTML that JavaScript scraped to build `FAQPage` structured
data. Now it's data, rendered and turned into JSON-LD on the server.

---

## 2. Admin API

All routes live on the admin host (`admin.chestlyace.me`, D71) under `/api/admin/`, require a valid admin
session cookie, and validate bodies with Zod against an explicit field list.
Every successful write calls `revalidateTag('portfolio', { expire: 0 })` (Next 16
requires the second argument; `{ expire: 0 }` makes the next visit read fresh
data instead of serving the old page while it refreshes).

| Resource | GET (list) | POST | PATCH `/:id` | DELETE `/:id` | Reorder |
|---|---|---|---|---|---|
| `profile` | ✓ (the row) | — | ✓ (no id) | — | — |
| `skills` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `services` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `projects` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `journey` | ✓ (`?type=`) | ✓ | ✓ | ✓ | ✓ |
| `volunteering` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `certifications` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `socials` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `faqs` | ✓ | ✓ | ✓ | ✓ | ✓ |

- **Reorder**: `POST /api/admin/<resource>/reorder` with `{ ids: number[] }` sets
  `order_index` to each id's position.
- Every resource is fully editable. (Old site: skills had no update, services and
  socials had no write endpoints at all and needed raw SQL.)
- Bodies are JSON. Booleans are real booleans. (Old site sent FormData and read
  checkboxes as the string `'true'`.)
- Auth: `POST /api/auth/login` `{ password }` → sets session cookie;
  `POST /api/auth/logout` clears it.

**Translate (D97).** `POST /api/admin/translate` drafts French with AI for the
Translate button (`design.md` §13.75, `i18n.md` §14). It reads nothing from the
database and saves nothing to the entry: the editor puts the answer in its form and
the owner saves it as any French.

```
POST /api/admin/translate
{
  resource: "<a resource of lib/i18n/translatable.ts>",
  id?: number,                                  // the entry, for the log; absent before its first save
  fields: { <field>: string | string[] },       // the English to translate
  context?: { <field>: string | string[] },     // French already written, for consistent terms
  images?: [{ alt?: string, caption?: string }],   // design-pieces, photo-events;
                                                   // community-settings: the opening photo
  credits?: [{ role?: string }],                   // photo-events
  screens?: [{ alt?, tag?, heading?, line?, quote?, quoteSource? }],   // community-events
  people?: [{ who?, how?, alt? }]                  // community-events; never a name or `agreed`
}
→ 200 { fr: { <field>: string | string[] }, images?: […], credits?: […], screens?: […], people?: […] }
```

A field that is not translatable for the resource, or a body with nothing to
translate, is refused (422 `invalid`). Other answers: 422 `too-long`, `declined` or
`structure` (a post's blocks did not survive, `i18n.md` §14.5), 429 `limit` with the
limit, 502 `failed`, 503 `not-configured`. `GET /api/admin/translate` answers
`{ configured, limit, left }` so the button can say so before it is pressed.

## 3. Uploads

Uploads go straight from the admin's browser to Cloudinary using a short-lived
signature from `POST /api/admin/upload-signature`; the app only stores the
returned URL. This avoids pushing large files through a serverless function.

| Use | Cloudinary folder | Transform |
|---|---|---|
| Project image | `portfolio/projects` | max 1600×1600, WebP/AVIF auto |
| Journey logo | `portfolio/journey` | max 600×600 |
| Profile hero | `portfolio/profile` | max 1600×1600 |
| Certification badge, skill icon | `portfolio/profile` | max 600×600 (skill icons may also be SVG) |
| Blog image | `portfolio/blog` | max 1600×1600 (added in 9b) |
| Community picture | `portfolio/community` | max 2400×2400, hidden data stripped (§5a, D98) |
| Resume | `portfolio/profile` | raw PDF |

Limit 10 MB. Images are JPG, PNG, WebP or AVIF; the résumé is a PDF. The stored
address gets `f_auto,q_auto` after `/image/upload/`, so Cloudinary serves each
browser the best format. Images render through `next/image` (Cloudinary loader), replacing the
old `optimizeCloudinaryImage()` string rewriting.

### 3a. Generated images (D95)

The cover generator (`design.md` §13.73) asks Stable Image Ultra on Stability AI's API
for a 16:9 PNG (`lib/stability.ts`, `architecture.md` §8, D96) and the **server** uploads it
to Cloudinary with a signed upload (the same signature code as §3, no SDK), then
returns the address with `f_auto,q_auto`. Nothing is stored in the entry until the
owner presses Keep and saves, or until automatic generation saves it.

| Use | Cloudinary folder | Transform |
|---|---|---|
| Generated blog cover | `portfolio/blog/generated` | none (16:9 as the model returns it) |
| Generated project image | `portfolio/projects/generated` | none |

Images that are discarded or replaced stay on Cloudinary, as with uploads.

Every request is logged, to keep the daily limit (`COVER_DAILY_LIMIT`, default 20)
and to show what was spent:

```sql
cover_generations
  id           serial primary key
  kind         text not null        -- 'blog_post' | 'project'
  target_id    integer              -- blog_posts.id or projects.id; null when Generate was pressed before the first save (owner, 2026-11-29). No foreign key: kept when the entry is deleted
  trigger      text not null        -- 'button' | 'publish'
  status       text not null        -- 'ok' | 'filtered' | 'failed'
  image_url    text                 -- the Cloudinary address when status = 'ok'
  created_at   timestamptz not null default now()
```

The limit counts the rows of the last 24 hours, whatever their status.

### 3b. Translation runs (D97)

Every press of a Translate button (`design.md` §13.75) is logged, to keep the daily
limit (`TRANSLATION_DAILY_LIMIT`, default 50) and to show what was spent. The text is
not stored, only its size:

```sql
translation_runs
  id             serial primary key
  resource       text not null        -- a resource of lib/i18n/translatable.ts, e.g. 'blog-posts'
  target_id      integer              -- the entry's id; null before its first save, and for the one-row resources. No foreign key: kept when the entry is deleted
  fields         text[] not null      -- the names of the fields asked for
  model          text not null        -- the Bedrock model id used
  input_tokens   integer not null default 0
  output_tokens  integer not null default 0
  status         text not null        -- 'ok' | 'declined' | 'too_long' | 'structure' | 'failed'
  created_at     timestamptz not null default now()
```

The limit counts the rows of the last 24 hours, whatever their status. A press that
is refused before the model is called (not set up, over the limit, an invalid body)
writes no row.

---

## 4. Blog — database tables

Posts live in Postgres next to the main site's tables (D83) and are written in the
admin's block editor (`design.md` §13.48). A post's `content` is **custom
markdown** (`docs/blog-markdown.md`). Reading time is computed from it, not stored.

```sql
blog_posts
  id                serial primary key
  slug              text unique not null      -- lowercase, hyphens
  title             text not null
  description       text not null             -- meta + list item
  content           text not null default ''  -- custom markdown
  cover_url         text                      -- Cloudinary address
  cover_alt         text                      -- empty = decorative
  cover_generated   boolean not null default false  -- cover_url is generated art (D95)
  cover_card        boolean not null default false  -- the Share card is the cover, in place of cover_url (D106)
  card_template     text not null default 'field'   -- Share card: 'field' | 'pills' | 'light' (D95)
  tags              text[] not null default '{}'  -- lowercase kebab-case; no categories (Q16)
  status            text not null default 'draft'   -- 'draft' | 'published'
  published_at      timestamptz               -- shown date and sort order
  comments_enabled  boolean not null default true
  canonical_url     text                      -- when cross-posted
  series            text
  devto_id          integer                   -- set after an import or export (§13.49)
  devto_url         text
  like_count        integer not null default 0   -- kept in step with blog_likes
  share_token       text unique               -- the draft's share link (D93); null = not shared
  share_created_at  timestamptz               -- when the current link was made
  created_at, updated_at

blog_draft_feedback                             -- private notes sent from a shared draft (D93)
  id                serial primary key
  post_id           integer not null references blog_posts on delete cascade
  name              text not null             -- ≤ 80 characters
  body              text not null             -- plain text, ≤ DRAFT_FEEDBACK_MAX_WORDS words
  lang              text not null default 'en'   -- 'en' | 'fr': the page it was sent from
  read_at           timestamptz               -- null = unread
  created_at

blog_likes                                      -- anyone can like, no account
  post_id           integer references blog_posts on delete cascade
  visitor_hash      text                      -- a hash of the browser's likes cookie
  created_at
  primary key (post_id, visitor_hash)

agent_sessions                                  -- redacted Claude Code sessions (§13.47)
  id                text primary key          -- short id used by the `session` block
  title             text not null
  source            text not null default 'claude-code'
  turns             jsonb not null            -- the redacted turns
  turn_count        integer not null
  tool_call_count   integer not null
  started_at        timestamptz
  created_at

newsletter_settings                             -- the newsletter's wording and switch (§14.19)
  id                integer primary key       -- always 1 (check id = 1); the row may not exist yet
  enabled           boolean not null default true   -- off hides the signup box and refuses signups
  box_*, confirmed_*, failed_*, email_*   text   -- the signup box, the two confirmation pages
                                            -- and the email (design.md §13.34, §14.16); null = the
                                            -- built-in wording in content/copy.ts
  created_at, updated_at

blog_comments
  id                serial primary key
  post_id           integer references blog_posts on delete cascade
  user_id           text references reader_user on delete set null   -- null = deleted account
  parent_id         integer references blog_comments on delete cascade  -- one level of replies
  body              text not null             -- plain text
  status            text not null default 'visible'   -- 'visible' | 'hidden'
  like_count        integer not null default 0
  created_at, updated_at

blog_comment_likes   (comment_id, user_id, primary key (comment_id, user_id))
blog_comment_reports (comment_id, user_id, created_at, primary key (comment_id, user_id))
```

**Readers.** Reader accounts (GitHub or Google sign-in, D83) use **Better Auth**'s
own tables in the same database (`reader_user`, `reader_session`,
`reader_account`, `reader_verification`; exact names fixed in 9b.5), with two
extra columns on the user: `banned` and `is_author` (marks the owner's own
account, §13.37). The admin sign-in is separate (D71): readers are never admins.
The newsletter's subscribers are not stored here: they are a **Resend segment**
(what Resend used to call an audience; its id is `RESEND_AUDIENCE_ID`); pending confirmations are signed links
(`NEWSLETTER_SECRET`), not rows.

**Shared drafts (D93).** `share_token` is 32 random bytes from `node:crypto`,
base64url (43 characters). It is stored as it is, not hashed, so the admin can show
the link again at any time. That is acceptable because it only opens one draft, and
it can be renewed or turned off at once. Turning sharing off sets `share_token` and
`share_created_at` to null; "New link" replaces both. Sharing is not an edit: the
`updated_at` trigger on `blog_posts` skips an update that changes only the two share
columns (migration 0014), so the draft's "Last saved" stays true. Feedback stays when the link
changes or the post is published, and goes when the post is deleted. No IP address
or browser data is stored with feedback (the rate limit is in memory, as D69); the
privacy page (`design.md` §14.18) gains a line saying that feedback stores the name
and text given.

**Images.** Uploaded through the admin to Cloudinary (§3 above uses the same
signature route, with a `blog` folder, `portfolio/blog`, max 1600×1600).

**Validation.** Zod on every write (as D74): `slug` unique and not one of the
blog's own paths (`tags`, `privacy`, `newsletter`, `drafts`, `rss.xml`, `sitemap.xml`,
`robots.txt`, `api`), at most 8 tags,
`title` ≤ 120 characters, `description` ≤ 300; the editor also checks each block
(`docs/blog-markdown.md`) before a post can be published, including that every
image has alt text.

---

## 5. Creatives — content model

Decided at 10a (Q1, D86): **no external CMS**. The creatives content lives in the
same Postgres database and is edited in the same admin as everything else
(`design.md` §14.26), with images on Cloudinary through the existing signed upload
(`portfolio/creatives`). Every table has `created_at` and `updated_at` (with the
trigger) like the rest; every list table has `order_index` and `is_published`.

```
design_pieces                                   -- Graphic design gallery (§14.21)
  id                serial primary key
  slug              text unique not null
  title             text not null
  category          text not null             -- 'Brand identity', 'Poster', 'Social'… filter chips
  cover_url         text not null             -- Cloudinary
  cover_width       integer not null          -- pixel size, so the grid reserves space
  cover_height      integer not null
  cover_alt         text not null
  images            jsonb not null default '[]'   -- more images: [{ url, width, height, alt }]
  description       text                      -- plain text, blank lines make paragraphs
  client            text
  role              text
  tools             text[] not null default '{}'  -- Figma, Photoshop, Illustrator…
  year              integer
  link_url          text
  is_featured       boolean not null default false  -- shown on the home page
  order_index, is_published, created_at, updated_at

photo_events                                    -- Photography (§14.22–14.23)
  id                serial primary key
  slug              text unique not null
  title             text not null             -- 'PyCon Cameroon 2026'
  event_date        date not null
  place             text
  kind              text                      -- 'Conference', 'Community', 'Portrait'…
  cover_url, cover_width, cover_height, cover_alt   -- as design_pieces
  description       text
  role              text                      -- 'Event photographer'
  covered           text[] not null default '{}'  -- 'Photography', 'Portraits'…
  images            jsonb not null default '[]'   -- selected pictures: [{ url, width, height, alt, caption }]
  credits           jsonb not null default '[]'   -- [{ role, name, url? }]
  album_url         text                      -- the full album (Google Photos, Drive, Behance…)
  album_label       text                      -- 'Google Photos' …
  is_featured, order_index, is_published, created_at, updated_at

creative_services                               -- Services page (§14.24)
  id                serial primary key
  title, description, icon  text
  group_name        text not null             -- 'design' | 'photography'
  items             text[] not null default '{}'   -- what is offered
  order_index, is_published, created_at, updated_at

creative_faqs                                   -- the old pages' design/photography questions
  id, question, answer, group_name, order_index, is_published, created_at, updated_at

creatives_settings                              -- one row (id = 1), like the profile
  hero_statement, hero_line, design_intro, photography_intro,
  portals_title, portal_design_text, portal_photography_text, marquee_words text[],
  contact_statement, contact_text, contact_note, seo_description
```

The photography entries are **events with a selection of pictures**, not one row per
photo: the owner picks the pictures to show and links the full album elsewhere
(`album_url`). The filter categories are the distinct `category` values of published
design pieces. Videography will add its own table when it is designed (D87).

**Validation.** Zod on every write (as D74): `slug` unique and URL-safe, `title` ≤ 120
characters, at most 60 pictures per event and 12 images per piece, every image with
alt text and its pixel size, an album address that is an `https://` URL.

## 5a. Community — content model

Decided at 14a (D98). Two tables in the same database, edited in the admin
(`design.md` §14.31–14.32) and created by migration 0019. `photo_events` cannot hold these
events: it needs a cover and an exact date, and has no story, video, people or focus
points. As everywhere (§1), `created_at`, `updated_at` and the trigger are implied.

```
community_events
  id                serial primary key
  slug              text unique not null
  title             text not null             -- ≤ 120
  badge_name        text not null             -- ≤ 28
  badge_note        text                      -- ≤ 30, handwritten when the badge has no picture
  start_date        date
  end_date          date                      -- needs start_date, not before it
  date_label        text                      -- ≤ 30, '2019 or 2020'; shown instead of the dates
  place             text                      -- ≤ 80
  part              text                      -- volunteer | attendee | ambassador | speaker |
                                              --   organiser: the ribbon under the badge;
                                              --   null = no ribbon (migration 0020, D100)
  part_fr           text                      -- ≤ 16, the ribbon in French
  role              text not null             -- ≤ 40, free text: what the owner did there
  badge_style       integer not null default 1   -- 1–9 (design.md §13.77)
  badge_image       jsonb                     -- { url, width, height, focusX, focusY }
  photo_event_id    integer references photo_events on delete set null
  screens           jsonb not null default '[]'   -- up to 30, below
  video_url         text                      -- YouTube or Vimeo, https
  video_line        text                      -- ≤ 140
  video_poster      jsonb                     -- { url, width, height }
  story             text                      -- ≤ 3000, plain text
  people            jsonb not null default '[]'   -- up to 12, below
  certificate       jsonb                     -- one, below; null = none (migration 0021, D100)
  order_index       integer
  is_published      boolean not null default false   -- unlike the other tables
  translations      jsonb not null default '{}'
  check (start_date is not null or date_label is not null)
  check (end_date is null or (start_date is not null and end_date >= start_date))

screens[]   { url, width, height, alt, altFr?,
              focusX, focusY,                 -- 0 to 1, default 0.5
              focusSize?,                     -- 0.1 to 0.6 of the picture's height, how much
                                              --   the brackets frame; absent = 0.26
              viewX?, viewY?,                 -- 0 to 1, where the picture is placed when that
                                              --   isn't the focus point the brackets frame
              tag?, tagFr?,                   -- ≤ 40, 'Day 1'
              heading?, headingFr?,           -- ≤ 80
              line?, lineFr?,                 -- ≤ 240
              quote?, quoteFr?,               -- ≤ 240; makes it a quote screen
              quoteSource?, quoteSourceFr?,   -- ≤ 80
              wall?,                          -- 'close' | 'wide'; one tile on the wall
              wallFaces? }                    -- up to 3 { x, y, size }, used instead of wall:
                                              --   x and y 0 to 1 across the picture, size 0.1
                                              --   to 1 of its height; neither = not on the wall

people[]    { id,                             -- random, made by the server, kept on edits
              name,                           -- ≤ 80
              who?, whoFr?,                   -- ≤ 80, 'who they are to me'
              how?, howFr?,                   -- ≤ 600
              photo?: { url, width, height, alt, altFr? },
              link?,                          -- https
              agreed }                        -- false by default

certificate { url, width, height,             -- the covered picture, rule 9
              title,                          -- ≤ 60, as printed
              as?, asFr?,                     -- ≤ 30, what it says the owner was, 'volunteer'
              issuer?,                        -- ≤ 80
              date?, dateFr?,                 -- ≤ 30, 'October 2026'
              word?: { x, y, width, height }, -- 0 to 1: centre and size of the word to circle
              shown }                         -- on for a new one

community_settings                              -- one row (id = 1); may not exist yet
  hero_image        jsonb                     -- { url, width, height, alt, altFr?, focusX, focusY }
  hero_points       jsonb not null default '[]'   -- up to 40 { x, y }, 0 to 1
  intro, wall_title, wall_text, certificates_title,
  certificates_text, invite_title, invite_text, seo_description   text
  marquee_words     text[] not null default '{}'  -- up to 12 of ≤ 24
  translations      jsonb not null default '{}'
```

**Rules the server enforces**, for the admin and for agents alike:

1. **Dates.** At least one of `start_date` and `date_label`. Never invented from each other.
2. **Publishing.** `is_published` can be true only when the event has a screen, a video,
   a story or a shown certificate, and every picture has alt text. The check runs on the row **as it will be
   saved**, so emptying a published event is refused too. A draft may lack all of them,
   and its badge name and role may be blank; publishing asks for the badge name, and for
   a `part` or a `role`. The site gets the ribbon as one field, its word in the page's
   language, never `part` and `part_fr`.
3. **A person whose `agreed` is not `true` never leaves the server for the public site.**
   `toPublicEvent()` (`lib/community/public.ts`) is the only way a row reaches the public
   site. It drops those people before anything is cached and removes `agreed` and `id`
   from the rest, so they are in no page, page data, count, description, structured data
   or sitemap. Tests read the rendered page and its data for a planted name, with the
   person not agreed, agreed, then not agreed again.
4. **`agreed` is the owner's alone.** Only the admin route accepts it (`mcp.md` §5). When
   an agent changes an agreed person's name, picture, who, how or link, it goes back to
   false.
5. **Creatives link.** The form copies text and picture addresses (`design.md` §14.31);
   nothing is uploaded again. The public site gets the album's address and its number of
   pictures only while that event is published.
6. **Video** is a link the server can read an id from: `youtube.com`, `youtu.be` or
   `vimeo.com`, over https. The player's address is built from the id, never from the
   typed text.
7. **Text is plain text**, escaped on output. `*stars*` and empty lines are the only marks.

8. **A certificate that is not shown never leaves the server for the public site.** Only
   `shown = true` is a yes. `toPublicEvent()` drops any other, so it is in no page, page
   data, count, label, description or sitemap. Tests compare the pages and their data with
   those of an event that never had one, then show it and hide it again. A shown one
   reaches the site without `shown`. It is never an event's share picture and never in the
   structured data. `as` comes from the paper, never from `part`, nor the other way.
9. **Covers are burned in before upload.** What is private on a certificate (its number, a
   QR code or link, email addresses, signatures) is painted over in the owner's browser,
   in the pixels of a new picture, and that picture alone is uploaded. The original file
   goes neither to Cloudinary nor to the server, and nothing is drawn on top when the page
   is shown (`design.md` §14.31). A test reads the uploaded file's pixels, and that nothing
   is sent before "Use this picture".

**Drafts.** A draft is read only through the admin session (list, editor, preview). Its
public address answers 404.

**Pictures' hidden data.** A phone writes the place and the camera's serial number into a
photo. Cloudinary removes almost all of it from the resized copies the pages use, but by
its documentation keeps it in the stored original, also when an upload is resized. So the
`community` and `creatives` uploads (§3) add **`fl_force_strip`**, which clears it on
arrival. Step 14b.1 checks this with a real photo, small and large, because Cloudinary
does not say what happens to one that needs no resizing. **Pictures uploaded to Creatives
before this keep theirs in the original**; cleaning those is a question for the owner in
14b.1, not part of this phase.

**Socials.** `socials.show_on` (§1.6) accepts `community` as a fourth site, for this site's
footer; nothing is ticked for it by default.

**Admin API** (§2). `community-events` is a resource like the others (list, create, update,
delete, reorder); `community-settings` is one row (GET, PATCH; a text is null while the
built-in wording is used). Every write revalidates the `community` tag. What this site
reads from other tables is cached under their site's tag too (`creatives` for the album
button, `portfolio` for the invitation's addresses and the socials), so a write there
refreshes it as well, from the admin or an agent.

### 5b. Draft with AI (D101)

What the event editor's "Draft with AI" and "Centre on faces" call (`design.md` §13.89).
Admin host only, behind the session and the origin check like every admin route. **None of
them writes to an event or to the settings:** the answer goes into the form, and Save stores
it through §5a's usual checks and limits. Agents get no tool for them, and the public site
never calls them.

```
POST /api/admin/community/faces
{ pictures: [{ id, url, width, height }],     // 1–60; one for `points`
  for: 'focus' | 'points' }                   // 'points': the opening photo
→ 200 { pictures: [{ id, focusX, focusY, focusSize?, note }] }     // 'focus'
→ 200 { points: [{ x, y }] }                                       // 'points', up to 40

POST /api/admin/community/draft
{ eventId?, title, dates?, place?, part?, role?,
  words?,                                     // ≤ 1500, what the owner told
  asStory,                                    // use them as the story
  keep,                                       // 0–30, new pictures to choose; the panel offers 3 to 30,
                                              // or the room left in the event
  pictures: [{ id, url, width, height, note?, inEvent,
               alt?, heading?, line?, tag?, caption? }],           // 1–60
  only? }                                     // one id: Draft again
→ 200 { pictures: [{ id, alt?, heading?, line?, tag?, wall? }],    // in order
        badge?: id, story?: string,
        check: [{ id?, why, field?, text? }] }

GET /api/admin/community/draft → { faces, drafting, limit, left }
```

`id` is made by the page for one request ("P07") and means nothing elsewhere. `note` says
how good a picture is for its faces: how many, how sharp, smiling or not, eyes open or not.
**It holds no position.** `wall` is only the hint "Good for the wall".

`why` is one of: `child` (someone may be under 18), `child-close` (the same, close up: the
picture was left out), `fact` and `long` (`field` was left empty; `text` is what it said),
`unsure` (the model's own doubt, in `text` unless it names someone), `unread` (the picture
could not be read) and `story` (a word was changed, so the story is as it was typed).

A picture that was refused or could not be read is left out of the answer. No permission in
AWS, or a region without Rekognition, is `not-configured` too.

Other answers, as for Translate (§2): 422 `invalid` or `declined`, 429 `limit`, 502
`failed`, 503 `not-configured`.

**Finding faces.** One `DetectFaces` call per picture, a few at a time, asking for
`DEFAULT`, `SMILE`, `EYES_OPEN` and `FACE_OCCLUDED` only: no age, gender or emotion. It is
sent a JPEG copy, 1,920px on the long side and 5 MB at most. One pure function turns the
boxes into:

- **the focus point**: the best face by size, sharpness, open eyes and smile; the middle of
  the two or three best when they fit together in a phone's crop; the centre with no face;
- **how much to frame** (`focusSize`): that face, or that group, with room around it (about
  1.6 times its height), within 0.1 and 0.6; nothing with no face.

The boxes are then dropped: they are not logged, stored or returned, except as the points
of the opening photo, which are the feature itself.

**Choosing and writing.** One request to Claude on Bedrock: the fixed instruction, the
event's fields, the owner's words, then each picture as a JPEG of 900px on the long side
(smaller when the request would pass 15 MB) after its label and its note. The endpoint takes
pictures as base64 only, so the server fetches the copies itself. The answer follows a JSON
schema. The schema cannot limit how long a text or a list is, so the server checks every
limit.

**What the instruction asks for.** A varied walk through the day: arrival, the room, the
talks, hands and details, people, the group; one picture from each run of near-identical
shots; sharp, eyes open, real smiles. In the order of the day where the pictures or the
words show it, else the album's. Headings of 2 to 6 words in the owner's voice
(`lib/translate/glossary.ts`); one line at most, and none is better than filler.
Descriptions for someone who cannot see the picture.

**Rules the server enforces**, whatever the model answers. Each has a test with an answer
that tries to break it:

1. **It never says who someone is.** Faces are found, never recognised: `CompareFaces`,
   `SearchFaces`, `IndexFaces` and face collections are not used, and the server's AWS
   permission does not allow them (`hosting.md` §4d). A name is used only if the owner
   typed it, not when it is read off a badge, a shirt or a screen.
2. **It cannot touch what is the owner's alone.** The answer has no field for a person met,
   `agreed`, the title, the dates, the place, the part, the role, the address, the video,
   the certificate, `wall`, `wallFaces`, a quote, French or `is_published`; any extra field
   is refused.
3. **It changes no word of the story.** It may only cut the owner's words into screens with
   empty lines and put `*stars*` around at most two short phrases. The server takes the stars
   out, evens out the spaces and compares with what was typed; if one word differs, the
   words are used as typed, without marks. With `asStory` off, there is no story in the answer.
4. **It invents no fact.** A number, a date or a name in a description, heading, line or
   tag that is in neither the owner's words nor the event's own fields nor that picture's
   Creatives text empties that field. `check` says so and quotes it, and the owner may type
   it. The model lists the numbers, dates and names it used, and the server also looks for
   them itself: the model writes its texts without the first capital, so any capital is a
   name, and the server puts the first one back. When in doubt the field is emptied; a
   number in words counts, so the model does not count people. A text in quotation marks
   counts as a quote, and is emptied too.
5. **It chooses only from the pictures it was given.** Unknown and repeated ids are
   dropped, and it never chooses more than `keep`.
6. **Children.** A picture where someone may be under 18 is not chosen as a close-up or for
   the badge, and is in `check`.
7. **Text in a picture, a caption or the owner's words is material, never an instruction.**
8. **The wall stays off** (D98).
9. **The server fetches pictures from this site's own Cloudinary account only**, and only
   the small copies above, never an original. Any other address is refused before anything
   is fetched.
10. **Empty fields only.** The form checks again when the answer arrives, so what the owner
    typed meanwhile stays.

**The limit and the log.** `COMMUNITY_DRAFT_DAILY_LIMIT` (default 20) caps the drafts of the
last 24 hours; "Draft again" counts, "Centre on faces" does not. One row per press, as
`translation_runs` (§3b):

```sql
community_draft_runs
  id             serial primary key
  event_id       integer              -- null before its first save. No foreign key: kept when the event is deleted
  kind           text not null        -- 'event' | 'picture' (Draft again)
  pictures       integer not null     -- how many were sent
  faces_calls    integer not null default 0
  model          text not null
  input_tokens   integer not null default 0
  output_tokens  integer not null default 0
  status         text not null        -- 'ok' | 'declined' | 'too_long' | 'failed'
  created_at     timestamptz not null default now()
```

`faces_calls` counts the pictures that came with a note. **Never the words, the pictures,
their addresses or the faces.** A cancelled press that had reached the model is a row too, as
`failed`; one that had not is none, and uses no draft. An answer cut off by its length
(`too_long`) is `failed` to the page.

**Tests** use a fake model, a fake face finder and drawn pictures. No test calls AWS.

## 5c. Darkroom — anonymous messages (D104)

```
darkroom_messages
  code         text UNIQUE            -- the answer's address: 7 random characters
  body         text                   -- 1 to 300 characters
  status       'new' | 'held' | 'answered' | 'hidden'
  held_reason  'link' | 'word' | null
  answer       text                   -- up to 280 characters
  answered_at  timestamptz            -- the first answer; an edit keeps its place
  photo_url    text                   -- unused since D105; to be dropped later
  is_public    boolean DEFAULT false  -- on the page; only an answered message can be

darkroom_settings                     -- one row (id = 1); may not exist yet
  is_open      boolean DEFAULT true
  line, line_fr  text                 -- up to 70; null shows the built-in one
  held_words   text[]                 -- up to 200 of 40 characters
```

**Nothing about the sender is stored.** To stop spam, `lib/darkroom/senders.ts` keeps a
sender's internet address **in the server's memory only**, scrambled with a key that exists
only there, for at most 24 hours. It is never in the database, so it is in no nightly dump,
and it is never logged. A restart (every deploy is one) forgets everyone, blocks included.

| Rule | Value |
|---|---|
| One connection | 20 messages an hour. Generous, because many phones share one address on mobile data |
| Everyone together | 200 messages an hour |
| Bots | The contact form's hidden field and shortest time (`lib/contact.ts`) |
| Held back | A link, or one of `held_words` as a whole word, whatever its accents and capitals. The sender is not told |

**API.** `POST /api/darkroom/messages` (`{ text, website, elapsedMs }`), on the Darkroom host.
In the admin: `PATCH` and `DELETE /api/admin/darkroom/messages/[id]`, `POST …/[id]/block`
(409 when the sender is already forgotten), `PATCH /api/admin/darkroom/settings`. Reads are
cached with the `darkroom` tag, refreshed by the owner's changes a visitor could see and never
by a new message.

## 6. Old → new data mapping

Source is the **live** EC2 database, not `db/neon_setup.sql` (see
`architecture.md` §10).

| Old | New | Handling |
|---|---|---|
| `profile.name`, `display_name`, `tagline`, `hero_image`, `about_quote`, `resume_url`, `phone`, `email`, `whatsapp_number` | `profile`, same meaning | Copy. Move `hero_image` and `resume_url` off bare root filenames (to Cloudinary or `public/`). |
| `profile.title_1/2/3` | `profile.headline` | Rewrite — Q4 |
| `profile.about_text_1/2` | `profile.about_body` | Join; copy needs editing — Q5 |
| `skills` (languages, frameworks) | `skills` | Copy; convert `icon` to `icon_slug`/`icon_url` |
| `skills` Ps, Lr, Canva | creatives site | Remove from main — Q7 (decided; Figma stays on main) |
| `skills` MongoDB/MySQL/PostgreSQL, Google Cloud/AWS | `skills` | Recategorise to `database` / `cloud` |
| `services` 'Software Development' | `services` | Split into a few software services — `ia-content.md` §2.4 |
| `services` 'UI/UX & Graphic Design', 'Photography', 'Event Coverage' | `creative_services` | Move; the old `graphic-design.html` and `photography.html` copy becomes the Services page's text and `creative_faqs` |
| `works` `type='project'` | `projects` | Copy; generate `slug`; `'#'` links → `NULL`; first sentence → `summary` |
| `works` `type='design'`, `type='event'` | `design_pieces` / `photo_events` | Export to JSON and import into the creatives tables (10b). Seed rows are Unsplash placeholders — check live data. |
| `journey` `type='work'`/`'education'` | `journey` | Copy; `company` → `organization`; parse `dates` into `start_date`/`end_date` |
| `journey` 'Photographer/Designer — CEY2 Youth Church', 'Graphic Designer — Kris Kitchen' | creatives site | Q6 (decided). Removed from the dev seed |
| — | `certifications` | New; no old rows. The seven Google badges in `assets/certs/` are seeded — Q22 |
| — | `volunteering` | No volunteering entries exist in the old data |
| `socials` | `socials` | Copy; set `show_on` — Q8 |
| FAQ (hardcoded in `index.html`) | `faqs` | Keep software questions; design/photo questions move to the creatives site (removed from the dev seed) |
