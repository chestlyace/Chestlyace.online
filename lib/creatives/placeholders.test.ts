import { describe, expect, it, vi } from "vitest";
import { inlinePlaceholders } from "./placeholders";

const PICTURE =
  "https://res.cloudinary.com/demo/image/upload/v1/portfolio/a.jpg";
const OTHER = "https://res.cloudinary.com/demo/image/upload/v1/portfolio/b.jpg";
const BLUR =
  "https://res.cloudinary.com/demo/image/upload/c_limit,w_24,e_blur:200,fl_strip_profile,f_auto,q_30/v1/portfolio/a.jpg";

const image = (bytes: number[], type = "image/webp") =>
  new Response(new Uint8Array(bytes), { headers: { "content-type": type } });

describe("inlinePlaceholders", () => {
  it("turns each picture's 24px blur into a data: address", async () => {
    const fetcher = vi.fn(async () => image([1, 2, 3]));
    const placeholders = await inlinePlaceholders([PICTURE], fetcher);
    expect(placeholders).toEqual({
      [PICTURE]: "data:image/webp;base64,AQID",
    });
    expect(fetcher).toHaveBeenCalledWith(
      BLUR,
      expect.objectContaining({ cache: "force-cache" }),
    );
  });

  it("leaves out a picture whose blur can't be fetched", async () => {
    const fetcher = vi.fn(async (url: string | URL | Request) => {
      if (String(url).includes("/a.jpg")) throw new Error("offline");
      return image([9]);
    });
    const placeholders = await inlinePlaceholders([PICTURE, OTHER], fetcher);
    expect(Object.keys(placeholders)).toEqual([OTHER]);
  });

  it("leaves out an error, a non-image or an oversized answer", async () => {
    for (const response of [
      new Response("nope", { status: 404 }),
      new Response("<html>", { headers: { "content-type": "text/html" } }),
      image(Array.from({ length: 5000 }, () => 0)),
    ]) {
      const placeholders = await inlinePlaceholders(
        [PICTURE],
        async () => response,
      );
      expect(placeholders).toEqual({});
    }
  });

  it("doesn't fetch anything for an image that isn't on Cloudinary", async () => {
    const fetcher = vi.fn();
    const placeholders = await inlinePlaceholders(
      ["https://example.com/a.jpg"],
      fetcher,
    );
    expect(placeholders).toEqual({});
    expect(fetcher).not.toHaveBeenCalled();
  });
});
