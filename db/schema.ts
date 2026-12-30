// Main-site schema — docs/content-schema.md §1.
// Every table has created_at/updated_at; a trigger (see migrations) keeps
// updated_at current on every UPDATE.
import { sql } from "drizzle-orm";
import type { SessionTurn } from "@/lib/blog/session/types";
import type { Translations } from "@/lib/i18n/localize";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
};

// The French version of a row's text (docs/i18n.md §5): `{ "fr": { "<field>": value } }`.
// The fields that may appear are listed in lib/i18n/translatable.ts.
const translationsColumn = {
  translations: jsonb("translations")
    .$type<Translations>()
    .notNull()
    .default(sql`'{}'::jsonb`),
};

const ordering = {
  orderIndex: integer("order_index").notNull().default(0),
  isPublished: boolean("is_published").notNull().default(true),
};

const emptyTextArray = sql`'{}'::text[]`;

export const profile = pgTable(
  "profile",
  {
    id: integer("id").primaryKey().default(1),
    name: text("name").notNull(),
    legalName: text("legal_name"),
    displayName: text("display_name"),
    headline: text("headline").notNull(),
    tagline: text("tagline"),
    availability: text("availability"),
    heroImageUrl: text("hero_image_url"),
    aboutQuote: text("about_quote"),
    aboutBody: text("about_body"),
    resumeUrl: text("resume_url"),
    email: text("email").notNull(),
    phone: text("phone"),
    whatsappNumber: text("whatsapp_number"),
    location: text("location"),
    // The hero's rotating outlined line (design.md §14.1): "Backend",
    // "Full-Stack", … — the component adds the "& ".
    headlineWords: text("headline_words")
      .array()
      .notNull()
      .default(emptyTextArray),
    ...translationsColumn,
    ...timestamps,
  },
  (t) => [
    check("profile_single_row", sql`${t.id} = 1`),
    check(
      "profile_availability",
      sql`${t.availability} IN ('open', 'limited', 'closed')`,
    ),
  ],
);

export const skills = pgTable(
  "skills",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    iconSlug: text("icon_slug"),
    iconUrl: text("icon_url"),
    ...ordering,
    ...timestamps,
  },
  (t) => [
    check(
      "skills_category",
      sql`${t.category} IN ('language', 'framework', 'tool', 'cloud', 'database')`,
    ),
  ],
);

export const services = pgTable("services", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull(),
  items: text("items").array().notNull().default(emptyTextArray),
  ...ordering,
  ...translationsColumn,
  ...timestamps,
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  techStack: text("tech_stack").array().notNull().default(emptyTextArray),
  categoryLabel: text("category_label"),
  liveUrl: text("live_url"),
  sourceUrl: text("source_url"),
  isLiveUrlPrivate: boolean("is_live_url_private").notNull().default(false),
  isSourceUrlPrivate: boolean("is_source_url_private").notNull().default(false),
  isFeatured: boolean("is_featured").notNull().default(false),
  // Case-study text for the project page (design.md §14.10). A section with no
  // text is hidden; with none at all the page falls back to `description`.
  problem: text("problem"),
  approach: text("approach"),
  outcome: text("outcome"),
  galleryUrls: text("gallery_urls").array().notNull().default(emptyTextArray),
  // The pixel size of each gallery image, by its address, measured when the project is
  // saved (lib/admin/gallerySizes.ts). Lets the gallery lay itself out before the pictures
  // load; an image with no entry is laid out when it arrives.
  gallerySizes: jsonb("gallery_sizes")
    .$type<Record<string, { width: number; height: number }>>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  // The Share card's template (design.md §13.72, D95).
  cardTemplate: text("card_template").notNull().default("field"),
  // `image_url` is generated art (D95, design.md §13.73).
  imageGenerated: boolean("image_generated").notNull().default(false),
  ...ordering,
  ...translationsColumn,
  ...timestamps,
});

const timelineColumns = {
  id: serial("id").primaryKey(),
  role: text("role").notNull(),
  organization: text("organization").notNull(),
  location: text("location"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  datesLabel: text("dates_label"),
  description: text("description"),
  logoUrl: text("logo_url"),
  linkUrl: text("link_url"),
};

export const journey = pgTable(
  "journey",
  {
    ...timelineColumns,
    type: text("type").notNull(),
    ...ordering,
    ...translationsColumn,
    ...timestamps,
  },
  (t) => [check("journey_type", sql`${t.type} IN ('work', 'education')`)],
);

export const volunteering = pgTable("volunteering", {
  ...timelineColumns,
  ...ordering,
  ...translationsColumn,
  ...timestamps,
});

// Certifications and course badges (design.md §13.17, Q22).
export const certifications = pgTable("certifications", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  issuer: text("issuer").notNull(),
  issuedOn: date("issued_on"),
  badgeUrl: text("badge_url"),
  credentialUrl: text("credential_url"),
  ...ordering,
  ...translationsColumn,
  ...timestamps,
});

export const socials = pgTable("socials", {
  id: serial("id").primaryKey(),
  platform: text("platform").notNull(),
  url: text("url").notNull(),
  icon: text("icon").notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  showOn: text("show_on")
    .array()
    .notNull()
    .default(sql`'{main,creatives,blog}'::text[]`),
  ...timestamps,
});

export const faqs = pgTable("faqs", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  ...ordering,
  ...translationsColumn,
  ...timestamps,
});

// Blog posts (docs/content-schema.md §4, D83): written in the admin's block
// editor as custom markdown (docs/blog-markdown.md). Likes, comments and agent
// sessions arrive with their own steps.
export const blogPosts = pgTable(
  "blog_posts",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    content: text("content").notNull().default(""),
    coverUrl: text("cover_url"),
    coverAlt: text("cover_alt"),
    tags: text("tags").array().notNull().default(emptyTextArray),
    status: text("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    commentsEnabled: boolean("comments_enabled").notNull().default(true),
    canonicalUrl: text("canonical_url"),
    series: text("series"),
    devtoId: integer("devto_id"),
    devtoUrl: text("devto_url"),
    likeCount: integer("like_count").notNull().default(0),
    // The draft's share link (D93, content-schema.md §4): null = not shared.
    shareToken: text("share_token").unique(),
    shareCreatedAt: timestamp("share_created_at", { withTimezone: true }),
    // The Share card's template (design.md §13.72, D95).
    cardTemplate: text("card_template").notNull().default("field"),
    // `cover_url` is generated art (D95, design.md §13.73).
    coverGenerated: boolean("cover_generated").notNull().default(false),
    // The Share card is the post's cover, instead of `cover_url` (D106).
    coverCard: boolean("cover_card").notNull().default(false),
    ...translationsColumn,
    ...timestamps,
  },
  (t) => [
    check("blog_posts_status", sql`${t.status} IN ('draft', 'published')`),
  ],
);

// Likes on a post (content-schema.md §4): anyone can like, no account. The visitor
// is only a hash of a first-party cookie, so the table holds nothing that names a
// person. One like per browser; `blog_posts.like_count` is kept in step with it.
export const blogLikes = pgTable(
  "blog_likes",
  {
    postId: integer("post_id")
      .notNull()
      .references(() => blogPosts.id, { onDelete: "cascade" }),
    visitorHash: text("visitor_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.visitorHash] })],
);

// Readers (docs/content-schema.md §4, D83): the accounts of people who sign in to
// comment, in Better Auth's own tables (its field names, ours for the tables).
// `banned` and `is_author` are our two extra columns on the user.
export const readerUser = pgTable("reader_user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  banned: boolean("banned").notNull().default(false),
  isAuthor: boolean("is_author").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const readerSession = pgTable("reader_session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => readerUser.id, { onDelete: "cascade" }),
});

export const readerAccount = pgTable("reader_account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => readerUser.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", {
    withTimezone: true,
  }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
    withTimezone: true,
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const readerVerification = pgTable("reader_verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Comments under a post (§13.37): plain text, one level of replies. A deleted
// account leaves its comments behind as "Deleted user" (`user_id` set null); a post
// or a parent comment going takes its comments with it.
// Private notes sent from a shared draft (D93, content-schema.md §4, design.md
// §13.69). Only the owner sees them; they go when the post is deleted.
export const blogDraftFeedback = pgTable(
  "blog_draft_feedback",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => blogPosts.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    body: text("body").notNull(),
    lang: text("lang").notNull().default("en"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("blog_draft_feedback_lang", sql`${t.lang} IN ('en', 'fr')`),
    index("blog_draft_feedback_post_idx").on(t.postId, t.createdAt),
  ],
);

export const blogComments = pgTable(
  "blog_comments",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => blogPosts.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => readerUser.id, {
      onDelete: "set null",
    }),
    parentId: integer("parent_id").references(
      (): AnyPgColumn => blogComments.id,
      {
        onDelete: "cascade",
      },
    ),
    body: text("body").notNull(),
    status: text("status").notNull().default("visible"),
    likeCount: integer("like_count").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    check("blog_comments_status", sql`${t.status} IN ('visible', 'hidden')`),
    index("blog_comments_post_idx").on(t.postId, t.createdAt),
  ],
);

export const blogCommentLikes = pgTable(
  "blog_comment_likes",
  {
    commentId: integer("comment_id")
      .notNull()
      .references(() => blogComments.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => readerUser.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.commentId, t.userId] })],
);

export const blogCommentReports = pgTable(
  "blog_comment_reports",
  {
    commentId: integer("comment_id")
      .notNull()
      .references(() => blogComments.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => readerUser.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.commentId, t.userId] })],
);

// A redacted Claude Code session, replayed by a post's `session` block
// (docs/content-schema.md §4). Only the redacted turns are kept.
export const agentSessions = pgTable("agent_sessions", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  source: text("source").notNull().default("claude-code"),
  turns: jsonb("turns").$type<SessionTurn[]>().notNull(),
  turnCount: integer("turn_count").notNull(),
  toolCallCount: integer("tool_call_count").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// The newsletter's wording and on/off switch (design.md §14.19), edited in the
// admin. One row (`id = 1`); a null text column uses the wording in
// content/copy.ts, so the row can start empty. The subscribers themselves are in
// Resend, not here.
export const newsletterSettings = pgTable(
  "newsletter_settings",
  {
    id: integer("id").primaryKey().default(1),
    enabled: boolean("enabled").notNull().default(true),
    boxLabel: text("box_label"),
    boxTitle: text("box_title"),
    boxText: text("box_text"),
    boxHelper: text("box_helper"),
    boxSuccess: text("box_success"),
    boxError: text("box_error"),
    boxInvalid: text("box_invalid"),
    boxRateLimited: text("box_rate_limited"),
    confirmedLabel: text("confirmed_label"),
    confirmedTitle: text("confirmed_title"),
    confirmedLead: text("confirmed_lead"),
    confirmedButton: text("confirmed_button"),
    failedLabel: text("failed_label"),
    failedTitle: text("failed_title"),
    failedLead: text("failed_lead"),
    failedButton: text("failed_button"),
    emailSubject: text("email_subject"),
    emailIntro: text("email_intro"),
    emailAction: text("email_action"),
    emailExpires: text("email_expires"),
    emailIgnore: text("email_ignore"),
    ...translationsColumn,
    ...timestamps,
  },
  (t) => [check("newsletter_settings_single_row", sql`${t.id} = 1`)],
);

// ---- Creatives (docs/content-schema.md §5, D86) -------------------------------------
// Design pieces, photography events, services and the page wording, edited in the
// admin; images are Cloudinary addresses with their pixel size so the gallery can
// reserve its space.

export type CreativeImage = {
  url: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
  /** The French `alt` and `caption` (docs/i18n.md §5: a sibling key). */
  altFr?: string;
  captionFr?: string;
};
export type EventCredit = {
  role: string;
  name: string;
  url?: string;
  /** The French `role`. */
  roleFr?: string;
};

export const designPieces = pgTable("design_pieces", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  coverUrl: text("cover_url").notNull(),
  coverWidth: integer("cover_width").notNull(),
  coverHeight: integer("cover_height").notNull(),
  coverAlt: text("cover_alt").notNull(),
  images: jsonb("images")
    .$type<CreativeImage[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  description: text("description"),
  client: text("client"),
  role: text("role"),
  tools: text("tools").array().notNull().default(emptyTextArray),
  year: integer("year"),
  linkUrl: text("link_url"),
  isFeatured: boolean("is_featured").notNull().default(false),
  ...ordering,
  ...translationsColumn,
  ...timestamps,
});

export const photoEvents = pgTable("photo_events", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  eventDate: date("event_date").notNull(),
  place: text("place"),
  kind: text("kind"),
  coverUrl: text("cover_url").notNull(),
  coverWidth: integer("cover_width").notNull(),
  coverHeight: integer("cover_height").notNull(),
  coverAlt: text("cover_alt").notNull(),
  description: text("description"),
  role: text("role"),
  covered: text("covered").array().notNull().default(emptyTextArray),
  images: jsonb("images")
    .$type<CreativeImage[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  credits: jsonb("credits")
    .$type<EventCredit[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  albumUrl: text("album_url"),
  albumLabel: text("album_label"),
  isFeatured: boolean("is_featured").notNull().default(false),
  ...ordering,
  ...translationsColumn,
  ...timestamps,
});

export const creativeServices = pgTable(
  "creative_services",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    icon: text("icon").notNull(),
    groupName: text("group_name").notNull(),
    items: text("items").array().notNull().default(emptyTextArray),
    ...ordering,
    ...translationsColumn,
    ...timestamps,
  },
  (t) => [
    check(
      "creative_services_group",
      sql`${t.groupName} IN ('design', 'photography')`,
    ),
  ],
);

export const creativeFaqs = pgTable(
  "creative_faqs",
  {
    id: serial("id").primaryKey(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    groupName: text("group_name").notNull(),
    ...ordering,
    ...translationsColumn,
    ...timestamps,
  },
  (t) => [
    check(
      "creative_faqs_group",
      sql`${t.groupName} IN ('design', 'photography')`,
    ),
  ],
);

// The creatives site's wording (design.md §14.26): one row (`id = 1`); a null
// column uses the built-in wording in content/copy.ts.
export const creativesSettings = pgTable(
  "creatives_settings",
  {
    id: integer("id").primaryKey().default(1),
    heroStatement: text("hero_statement"),
    heroLine: text("hero_line"),
    designIntro: text("design_intro"),
    photographyIntro: text("photography_intro"),
    portalsTitle: text("portals_title"),
    portalDesignText: text("portal_design_text"),
    portalPhotographyText: text("portal_photography_text"),
    marqueeWords: text("marquee_words").array(),
    contactStatement: text("contact_statement"),
    contactText: text("contact_text"),
    contactNote: text("contact_note"),
    seoDescription: text("seo_description"),
    ...translationsColumn,
    ...timestamps,
  },
  (t) => [check("creatives_settings_single_row", sql`${t.id} = 1`)],
);

// ---- Community (docs/content-schema.md §5a, D98) --------------------------------------
// Tech events the owner showed up for. An event may have no picture and no exact date,
// and starts as a draft. A person in `people` reaches the public site only when `agreed`
// is true: public reads go through `toPublicEvent` (lib/community/public.ts).

export type CommunityPicture = {
  url: string;
  width: number;
  height: number;
  /** May be blank in a draft, never in a published event. */
  alt: string;
  altFr?: string;
};

/** Where to look in a picture: 0 to 1 from its left and top. */
export type FocusPoint = { focusX: number; focusY: number };

/** A square of a picture: its middle, 0 to 1, and its share of the height, 0.1 to 1. */
export type WallFace = { x: number; y: number; size: number };

export type CommunityScreen = CommunityPicture &
  FocusPoint & {
    /** How much of the picture's height the brackets frame, 0.1 to 0.6; absent: 0.26. */
    focusSize?: number;
    /** Where the picture is placed, 0 to 1, when that isn't its focus point. */
    viewX?: number;
    viewY?: number;
    tag?: string;
    tagFr?: string;
    heading?: string;
    headingFr?: string;
    line?: string;
    lineFr?: string;
    /** Makes it a quote screen. */
    quote?: string;
    quoteFr?: string;
    quoteSource?: string;
    quoteSourceFr?: string;
    /** On the home page's wall, cropped close or wide; absent: not there. */
    wall?: "close" | "wide";
    /** The faces it gives the wall instead, up to 3. */
    wallFaces?: WallFace[];
  };

export type CommunityPerson = {
  /** Made by the server, kept while the person is edited. */
  id: string;
  name: string;
  who?: string;
  whoFr?: string;
  how?: string;
  howFr?: string;
  photo?: CommunityPicture;
  link?: string;
  /** They said yes to being shown. Only the owner sets it. */
  agreed: boolean;
};

export type BadgeImage = Omit<CommunityPicture, "alt" | "altFr"> & FocusPoint;
export type VideoPoster = Omit<CommunityPicture, "alt" | "altFr">;

/** How the owner took part, on the ribbon under the badge (design.md §13.77). */
export type CommunityPart =
  "volunteer" | "attendee" | "ambassador" | "speaker" | "organiser";

/** The one certificate of an event, its private parts already covered in the picture. */
export type CommunityCertificate = Omit<CommunityPicture, "alt" | "altFr"> & {
  /** As printed on it. */
  title: string;
  /** What the paper says the owner was; never taken from the event's `part`. */
  as?: string;
  asFr?: string;
  issuer?: string;
  /** In words: "October 2026". */
  date?: string;
  dateFr?: string;
  /** The word the pencil circles: its centre and its size, 0 to 1. */
  word?: { x: number; y: number; width: number; height: number };
  /** False: kept, but nowhere on the site. */
  shown: boolean;
};

export const communityEvents = pgTable(
  "community_events",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    badgeName: text("badge_name").notNull(),
    badgeNote: text("badge_note"),
    startDate: date("start_date"),
    endDate: date("end_date"),
    dateLabel: text("date_label"),
    place: text("place"),
    role: text("role").notNull(),
    part: text("part").$type<CommunityPart>(),
    partFr: text("part_fr"),
    badgeStyle: integer("badge_style").notNull().default(1),
    badgeImage: jsonb("badge_image").$type<BadgeImage>(),
    photoEventId: integer("photo_event_id").references(() => photoEvents.id, {
      onDelete: "set null",
    }),
    screens: jsonb("screens")
      .$type<CommunityScreen[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    videoUrl: text("video_url"),
    videoLine: text("video_line"),
    videoPoster: jsonb("video_poster").$type<VideoPoster>(),
    story: text("story"),
    people: jsonb("people")
      .$type<CommunityPerson[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    certificate: jsonb("certificate").$type<CommunityCertificate>(),
    orderIndex: integer("order_index").notNull().default(0),
    isPublished: boolean("is_published").notNull().default(false),
    ...translationsColumn,
    ...timestamps,
  },
  (t) => [
    check(
      "community_events_dated",
      sql`${t.startDate} IS NOT NULL OR ${t.dateLabel} IS NOT NULL`,
    ),
    check(
      "community_events_end_after_start",
      sql`${t.endDate} IS NULL OR (${t.startDate} IS NOT NULL AND ${t.endDate} >= ${t.startDate})`,
    ),
    check("community_events_badge_style", sql`${t.badgeStyle} BETWEEN 1 AND 9`),
    check(
      "community_events_part",
      sql`${t.part} IN ('volunteer', 'attendee', 'ambassador', 'speaker', 'organiser')`,
    ),
  ],
);

export type HeroImage = CommunityPicture & FocusPoint;
export type HeroPoint = { x: number; y: number };

// The home page's opening photo and wording (design.md §14.32): one row (`id = 1`); a
// null text uses the built-in wording in content/messages.
export const communitySettings = pgTable(
  "community_settings",
  {
    id: integer("id").primaryKey().default(1),
    heroImage: jsonb("hero_image").$type<HeroImage>(),
    heroPoints: jsonb("hero_points")
      .$type<HeroPoint[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    intro: text("intro"),
    wallTitle: text("wall_title"),
    wallText: text("wall_text"),
    certificatesTitle: text("certificates_title"),
    certificatesText: text("certificates_text"),
    inviteTitle: text("invite_title"),
    inviteText: text("invite_text"),
    seoDescription: text("seo_description"),
    marqueeWords: text("marquee_words")
      .array()
      .notNull()
      .default(emptyTextArray),
    ...translationsColumn,
    ...timestamps,
  },
  (t) => [check("community_settings_single_row", sql`${t.id} = 1`)],
);

// ---- Agent access (docs/mcp.md §3, D92) ----------------------------------------------
// API tokens an agent uses to reach the MCP endpoint, created by the owner in the admin.
// Only the SHA-256 hash of a token is stored, with its first characters to recognise it.

export const agentTokens = pgTable("agent_tokens", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  prefix: text("prefix").notNull(),
  scopes: text("scopes").array().notNull().default(emptyTextArray),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// What agents did: one row per tool call, kept 90 days. The token's name is copied so a
// deleted token's history still reads.
export const agentActivity = pgTable(
  "agent_activity",
  {
    id: serial("id").primaryKey(),
    tokenId: integer("token_id").references(() => agentTokens.id, {
      onDelete: "set null",
    }),
    tokenName: text("token_name").notNull(),
    tool: text("tool").notNull(),
    ok: boolean("ok").notNull(),
    summary: text("summary").notNull().default(""),
    error: text("error"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("agent_activity_at_idx").on(t.at)],
);

// Every request for generated art (D95, content-schema.md §3a): the daily limit counts
// these, and they show what was spent. `target_id` is the post's or project's id, or
// null for one not saved yet; no foreign key, so the row stays when the entry goes.
export const coverGenerations = pgTable(
  "cover_generations",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull(),
    targetId: integer("target_id"),
    trigger: text("trigger").notNull(),
    status: text("status").notNull(),
    imageUrl: text("image_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("cover_generations_kind", sql`${t.kind} IN ('blog_post', 'project')`),
    check(
      "cover_generations_trigger",
      sql`${t.trigger} IN ('button', 'publish')`,
    ),
    check(
      "cover_generations_status",
      sql`${t.status} IN ('ok', 'filtered', 'failed')`,
    ),
    index("cover_generations_created_at_idx").on(t.createdAt),
  ],
);

// Every press of a Translate button (D97, content-schema.md §3b): the daily limit
// counts these, and they show what was spent. The text itself is never stored.
// `target_id` is the entry's id, or null for one not saved yet and for the one-row
// resources; no foreign key, so the row stays when the entry goes.
export const translationRuns = pgTable(
  "translation_runs",
  {
    id: serial("id").primaryKey(),
    resource: text("resource").notNull(),
    targetId: integer("target_id"),
    fields: text("fields").array().notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "translation_runs_status",
      sql`${t.status} IN ('ok', 'declined', 'too_long', 'structure', 'failed')`,
    ),
    index("translation_runs_created_at_idx").on(t.createdAt),
  ],
);

// One row per press of "Draft with AI" in the Community editor (docs/content-schema.md §5b,
// D101): what enforces COMMUNITY_DRAFT_DAILY_LIMIT and shows what was spent. Never the
// words, the pictures, their addresses or the faces. `event_id` is null before the event's
// first save; no foreign key, so the row stays when the event goes.
export const communityDraftRuns = pgTable(
  "community_draft_runs",
  {
    id: serial("id").primaryKey(),
    eventId: integer("event_id"),
    kind: text("kind").notNull(),
    pictures: integer("pictures").notNull(),
    facesCalls: integer("faces_calls").notNull().default(0),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("community_draft_runs_kind", sql`${t.kind} IN ('event', 'picture')`),
    check(
      "community_draft_runs_status",
      sql`${t.status} IN ('ok', 'declined', 'too_long', 'failed')`,
    ),
    index("community_draft_runs_created_at_idx").on(t.createdAt),
  ],
);

// ---- Darkroom (docs/content-schema.md §5c, D104) ---------------------------------------
// Anonymous messages and the owner's answers. Nothing about the sender is ever stored
// here: what stops spam lives in the server's memory only (lib/darkroom/senders.ts), so
// it is in no backup either. `code` is the answer's public address: random, so it says
// nothing about how many messages there are.
export const darkroomMessages = pgTable(
  "darkroom_messages",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    body: text("body").notNull(),
    status: text("status").notNull().default("new"),
    heldReason: text("held_reason"),
    answer: text("answer"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    // Unused since the owner took photos out of answers (D105). Kept for now: dropping it
    // would break the running site while a deploy builds.
    photoUrl: text("photo_url"),
    isPublic: boolean("is_public").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    check(
      "darkroom_messages_status",
      sql`${t.status} IN ('new', 'held', 'answered', 'hidden')`,
    ),
    check(
      "darkroom_messages_held_reason",
      sql`${t.heldReason} IN ('link', 'word')`,
    ),
    // Only an answered message can be on the page.
    check(
      "darkroom_messages_public",
      sql`NOT ${t.isPublic} OR (${t.status} = 'answered' AND ${t.answer} IS NOT NULL)`,
    ),
    index("darkroom_messages_status_idx").on(t.status, t.id),
  ],
);

// One row (`id = 1`): whether the page takes messages, its line in both languages (null
// uses the built-in wording), and the words that hold a message back.
export const darkroomSettings = pgTable(
  "darkroom_settings",
  {
    id: integer("id").primaryKey().default(1),
    isOpen: boolean("is_open").notNull().default(true),
    line: text("line"),
    lineFr: text("line_fr"),
    heldWords: text("held_words").array().notNull().default(emptyTextArray),
    ...timestamps,
  },
  (t) => [check("darkroom_settings_single_row", sql`${t.id} = 1`)],
);
