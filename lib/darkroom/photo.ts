// A print's photo at the size it is shown (design.md §13.92), cut by Cloudinary. The
// picture maker and the preview card can't read WebP or AVIF, so they ask for JPEG.

const PREFIX = "/image/upload/";

export function isPhotoUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.pathname.includes(PREFIX)
    );
  } catch {
    return false;
  }
}

export function printPhoto(
  url: string,
  width: number,
  height: number,
  format: "auto" | "jpg" = "auto",
): string {
  if (!isPhotoUrl(url)) return url;
  const parsed = new URL(url);
  parsed.pathname = parsed.pathname.replace(
    /\/image\/upload\/(?:[^/]*(?:f_auto|q_auto)[^/]*\/)?/,
    `${PREFIX}c_fill,w_${width},h_${height},q_auto,f_${format}/`,
  );
  return parsed.toString();
}
