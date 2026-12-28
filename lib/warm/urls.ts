import type { communitySettings, photoEvents } from "@/db/schema";
import { placeholderUrl, resizedUrl } from "@/lib/cloudinary";
import { badgeOf } from "@/lib/community/badge";
import { communityCopy } from "@/lib/community/copy";
import { frameImage, heroImages, tileImage } from "@/lib/community/crop";
import {
  BADGE_WIDTH,
  CERTIFICATE_WIDTHS,
  FRAME_WIDTH,
  HELD_BADGE_WIDTH,
  PERSON_WIDTH,
  POSTER_WIDTH,
  SCREEN_WIDTHS,
  WALL_WIDTHS,
} from "@/lib/community/imageWidths";
import { shareImage } from "@/lib/community/meta";
import {
  toPublicEvent,
  type CommunityEventRow,
  type PublicScreen,
} from "@/lib/community/public";
import { wallCrops } from "@/lib/community/wall";
import {
  EVENT_HERO_WIDTHS,
  EVENT_TILE_WIDTHS,
  PICTURE_LIGHTBOX_WIDTHS,
  PICTURE_TILE_WIDTHS,
} from "@/lib/creatives/eventImageWidths";

// Every address a saved event's pages ask Cloudinary for, made by the functions the pages
// use, so the two can't drift apart. Pure.

type PhotoEvent = Pick<typeof photoEvents.$inferSelect, "coverUrl" | "images">;
type Settings = Pick<typeof communitySettings.$inferSelect, "heroImage">;

const sized = (url: string, widths: readonly number[]) =>
  widths.map((width) => resizedUrl(url, width));

const tileSources = (screen: PublicScreen) =>
  wallCrops(screen).flatMap((crop) =>
    WALL_WIDTHS.map((width) => tileImage(screen, crop, width).src),
  );

/** Each once, and only Cloudinary's: anything else is served as it is. */
const onCloudinary = (urls: readonly (string | null)[]): string[] => [
  ...new Set(
    urls.filter(
      (url): url is string =>
        url?.startsWith("https://res.cloudinary.com/") ?? false,
    ),
  ),
];

/** A Creatives event: its hero, its tile, its pictures and their lightbox, the blurs. */
export const photoEventUrls = ({ coverUrl, images }: PhotoEvent): string[] =>
  onCloudinary([
    ...sized(coverUrl, [...EVENT_HERO_WIDTHS, ...EVENT_TILE_WIDTHS]),
    placeholderUrl(coverUrl),
    ...images.flatMap(({ url }) => [
      ...sized(url, [...PICTURE_TILE_WIDTHS, ...PICTURE_LIGHTBOX_WIDTHS]),
      placeholderUrl(url),
    ]),
  ]);

/**
 * A Community event: its badge, its screens, the contact sheet, the wall and its link
 * preview, its certificate. Read through `toPublicEvent`, so nobody who has not agreed to
 * be shown has their picture asked for, nor a certificate that is not shown.
 */
export function communityEventUrls(row: CommunityEventRow): string[] {
  const event = toPublicEvent(row, "en", null);
  const badge = badgeOf(event).picture;
  const poster = event.video?.poster;
  return onCloudinary([
    ...(badge ? sized(badge.url, [BADGE_WIDTH, HELD_BADGE_WIDTH]) : []),
    shareImage(event),
    ...event.screens.flatMap((screen) => [
      ...sized(screen.url, SCREEN_WIDTHS),
      placeholderUrl(screen.url),
      frameImage(screen, FRAME_WIDTH).src,
      ...tileSources(screen),
    ]),
    poster ? resizedUrl(poster.url, POSTER_WIDTH) : null,
    ...event.people.map(
      ({ photo }) => photo && resizedUrl(photo.url, PERSON_WIDTH),
    ),
    ...(event.certificate
      ? sized(event.certificate.url, CERTIFICATE_WIDTHS)
      : []),
  ]);
}

/** The Community home's opening photo, in its two shapes. */
export function communitySettingsUrls(settings: Settings): string[] {
  const { hero } = communityCopy(settings);
  return onCloudinary(
    hero
      ? [...heroImages(hero, "tall"), ...heroImages(hero, "wide")].map(
          ({ url }) => url,
        )
      : [],
  );
}
