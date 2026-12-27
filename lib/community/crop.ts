import type { WallFace } from "@/db/schema";
import { cropUrl, resizedUrl } from "@/lib/cloudinary";
import { focusPosition, type Point } from "./focus";

// Cutting pictures on the server that keeps them (design.md §13.86, §14.29), so a phone
// never downloads the parts it does not show. Pure.

export type Box = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };
type Focused = Size & { focusX: number; focusY: number };

const clamp = (value: number, most: number) =>
  Math.min(Math.max(0, most), Math.max(0, value));

/**
 * The largest box of a shape (width over height) inside a picture, `share` of its height
 * at most, as near its focus point as the edges allow. In whole pixels.
 */
export function cropBox(
  picture: Focused,
  ratio: number,
  { share = 1, bottom = false }: { share?: number; bottom?: boolean } = {},
): Box {
  const height = Math.floor(
    Math.min(picture.height * share, picture.width / ratio),
  );
  const width = Math.min(picture.width, Math.floor(height * ratio));
  return {
    width,
    height,
    x: Math.round(
      clamp(picture.focusX * picture.width - width / 2, picture.width - width),
    ),
    y: Math.round(
      bottom
        ? picture.height - height
        : clamp(
            picture.focusY * picture.height - height / 2,
            picture.height - height,
          ),
    ),
  };
}

/** The opening photo's two shapes: a phone's and a laptop's. */
export const HERO_SHAPES = {
  tall: { ratio: 9 / 16, widths: [480, 720, 1080] },
  wide: { ratio: 16 / 9, widths: [1100, 1600, 2400] },
} as const;
export type HeroShape = keyof typeof HERO_SHAPES;
/** Which one: the media query of the `<picture>` and of the brackets. */
export const TALL_SCREEN = "(max-aspect-ratio: 3/4)";

/** The part of the photo a shape shows, resting on the photo's bottom edge. */
export const heroBox = (picture: Focused, shape: HeroShape): Box =>
  cropBox(picture, HERO_SHAPES[shape].ratio, { bottom: true });

/** The photo cut to a shape, in each width; none when it isn't on Cloudinary. */
export function heroImages(
  picture: Focused & { url: string },
  shape: HeroShape,
): { url: string; width: number }[] {
  const box = heroBox(picture, shape);
  return HERO_SHAPES[shape].widths.flatMap((width) => {
    const url = cropUrl(picture.url, box, width);
    return url ? [{ url, width }] : [];
  });
}

export const heroSrcSet = (
  picture: Focused & { url: string },
  shape: HeroShape,
): string =>
  heroImages(picture, shape)
    .map(({ url, width }) => `${url} ${width}w`)
    .join(", ") || picture.url;

/** How many times larger `box` is drawn to cover a view. */
export const drawnScale = (box: Box, view: Size): number =>
  Math.max(view.width / box.width, view.height / box.height);

/**
 * Where a point of the whole photo is on the screen, in pixels, when `box` of it covers a
 * view from its bottom edge up. Null when it is outside.
 */
export function pointInView(
  point: Point,
  picture: Size,
  box: Box,
  view: Size,
): Point | null {
  const scale = drawnScale(box, view);
  const x =
    (point.x * picture.width - box.x - box.width / 2) * scale + view.width / 2;
  const y =
    view.height - (box.y + box.height - point.y * picture.height) * scale;
  return x >= 0 && y >= 0 && x <= view.width && y <= view.height
    ? { x, y }
    : null;
}

function cutImage(
  picture: Focused & { url: string },
  ratio: number,
  share: number,
  width: number,
): { src: string; position: string } {
  const cut = cropUrl(picture.url, cropBox(picture, ratio, { share }), width);
  return cut
    ? { src: cut, position: "50% 50%" }
    : {
        src: resizedUrl(picture.url, width),
        position: focusPosition(picture, ratio),
      };
}

/** A frame of the contact sheet: 3:2, around the focus point (design.md §13.83). */
export const frameImage = (picture: Focused & { url: string }, width: number) =>
  cutImage(picture, 3 / 2, 1, width);

/** A square of the wall, around a face or the picture's focus point. */
export const tileImage = (
  picture: Focused & { url: string },
  { x, y, size }: WallFace,
  width: number,
) => cutImage({ ...picture, focusX: x, focusY: y }, 1, size, width);
