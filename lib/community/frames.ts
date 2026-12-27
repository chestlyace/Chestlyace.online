import { responsiveImage } from "@/lib/cloudinary";
import { SCREEN_WIDTHS } from "./imageWidths";

// How much of a picture an event's screen downloads (design.md §13.82). Pure.

/** The part of a photo screen its picture fills. */
export const PHOTO_SHARE = 0.83;

type Connection = { saveData?: boolean; effectiveType?: string };

/** Save-Data, or a connection the browser calls 2G or 3G. */
export const isSlow = (connection: Connection | undefined): boolean =>
  Boolean(
    connection?.saveData || /[23]g/.test(connection?.effectiveType ?? ""),
  );

export function screenImage(
  picture: { url: string; width: number; height: number },
  {
    small,
    share,
    half = false,
  }: {
    /** Nothing over 1100 wide. */
    small: boolean;
    /** How much of the screen's height it fills. */
    share: number;
    /** It fills only the left half from 760px. */
    half?: boolean;
  },
) {
  const { src, srcSet } = responsiveImage(
    picture.url,
    small ? SCREEN_WIDTHS.slice(0, 2) : SCREEN_WIDTHS,
  );
  // It covers its area, so a wide picture is wider than the screen.
  const covers = (across: number, high: number) =>
    `max(${across}vw, ${Math.ceil((picture.width / picture.height) * high * 100)}vh)`;
  return {
    src,
    srcSet,
    sizes: half
      ? `(min-width: 760px) ${covers(50, 1)}, ${covers(100, share)}`
      : covers(100, share),
  };
}
