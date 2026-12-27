import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_RULES,
  optimizeCloudinaryUrl,
  placeholderUrl,
  resizedUrl,
  responsiveImage,
  thumbnailUrl,
} from "./cloudinary";
import { signParams, signedUpload } from "./cloudinaryServer";

const env = {
  CLOUDINARY_CLOUD_NAME: "demo",
  CLOUDINARY_API_KEY: "123456",
  CLOUDINARY_API_SECRET: "s3cret",
};

const sha1 = (text: string) => createHash("sha1").update(text).digest("hex");

describe("signParams", () => {
  it("signs the sorted name=value pairs with the secret on the end", () => {
    expect(
      signParams({ timestamp: 1315060510, public_id: "sample" }, "abcd"),
    ).toBe(sha1("public_id=sample&timestamp=1315060510abcd"));
  });

  it("doesn't care what order the parameters come in", () => {
    expect(signParams({ b: 2, a: 1 }, "k")).toBe(
      signParams({ a: 1, b: 2 }, "k"),
    );
  });
});

describe("signedUpload", () => {
  const now = Date.UTC(2026, 9, 6, 12, 0, 0);

  it("signs the folder, formats, transformation and time for an image", () => {
    const up = signedUpload("project", env, now)!;
    const timestamp = Math.floor(now / 1000);
    expect(up).toMatchObject({
      uploadUrl: "https://api.cloudinary.com/v1_1/demo/image/upload",
      apiKey: "123456",
      folder: "portfolio/projects",
      transformation: "c_limit,w_1600,h_1600",
      allowedFormats: "jpg,png,webp,avif",
      maxBytes: MAX_UPLOAD_BYTES,
      timestamp,
    });
    expect(up.signature).toBe(
      sha1(
        `allowed_formats=jpg,png,webp,avif&folder=portfolio/projects&timestamp=${timestamp}&transformation=c_limit,w_1600,h_1600s3cret`,
      ),
    );
  });

  it("puts creatives images in portfolio/creatives, at most 2400×2400", () => {
    const up = signedUpload("creatives", env, now)!;
    expect(up.folder).toBe("portfolio/creatives");
    expect(up.transformation).toBe("c_limit,fl_force_strip,w_2400,h_2400");
  });

  it("strips a photo's hidden data on arrival for Community and Creatives", () => {
    const up = signedUpload("community", env, now)!;
    expect(up.folder).toBe("portfolio/community");
    for (const use of ["community", "creatives"] as const)
      expect(UPLOAD_RULES[use].transformation).toContain("fl_force_strip");
  });

  it("puts blog images in portfolio/blog, at most 1600×1600", () => {
    const up = signedUpload("blog", env, now)!;
    expect(up.folder).toBe("portfolio/blog");
    expect(up.transformation).toBe("c_limit,w_1600,h_1600");
    expect(up.allowedFormats).toBe("jpg,png,webp,avif");
  });

  it("sends the résumé as a raw PDF with no transformation", () => {
    const up = signedUpload("resume", env, now)!;
    expect(up.uploadUrl).toBe(
      "https://api.cloudinary.com/v1_1/demo/raw/upload",
    );
    expect(up.transformation).toBeUndefined();
    expect(up.allowedFormats).toBe("pdf");
    expect(up.signature).toBe(
      sha1(
        `allowed_formats=pdf&folder=portfolio/profile&timestamp=${Math.floor(now / 1000)}s3cret`,
      ),
    );
  });

  it("follows the folders and sizes in content-schema.md §3", () => {
    expect(UPLOAD_RULES.logo).toMatchObject({
      folder: "portfolio/journey",
      transformation: "c_limit,w_600,h_600",
    });
    expect(UPLOAD_RULES.profile).toMatchObject({
      folder: "portfolio/profile",
      transformation: "c_limit,w_1600,h_1600",
    });
    expect(UPLOAD_RULES.icon.formats).toContain("svg");
    expect(UPLOAD_RULES.badge.formats).not.toContain("svg");
  });

  it("is null without Cloudinary set up, and never leaks the secret", () => {
    expect(signedUpload("project", {}, now)).toBeNull();
    expect(
      signedUpload("project", { ...env, CLOUDINARY_API_SECRET: "" }, now),
    ).toBeNull();
    expect(JSON.stringify(signedUpload("project", env, now))).not.toContain(
      "s3cret",
    );
  });
});

describe("optimizeCloudinaryUrl", () => {
  it("adds f_auto,q_auto after /upload/ once", () => {
    const url =
      "https://res.cloudinary.com/demo/image/upload/v123/portfolio/projects/a.png";
    const once = optimizeCloudinaryUrl(url);
    expect(once).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v123/portfolio/projects/a.png",
    );
    expect(optimizeCloudinaryUrl(once)).toBe(once);
  });

  it("leaves everything else alone", () => {
    for (const url of [
      "https://res.cloudinary.com/demo/raw/upload/v1/portfolio/profile/cv.pdf",
      "https://example.com/image/upload/a.png",
      "/certs/a.png",
      "not a url",
    ]) {
      expect(optimizeCloudinaryUrl(url)).toBe(url);
    }
  });
});

describe("thumbnailUrl", () => {
  it("asks Cloudinary for a small square, replacing the delivery options already there", () => {
    expect(
      thumbnailUrl(
        "https://res.cloudinary.com/x/image/upload/f_auto,q_auto/v1/a/b.webp",
        96,
      ),
    ).toBe(
      "https://res.cloudinary.com/x/image/upload/c_fill,w_96,h_96,f_auto,q_auto/v1/a/b.webp",
    );
    expect(
      thumbnailUrl("https://res.cloudinary.com/x/image/upload/v1/a.png", 48),
    ).toBe(
      "https://res.cloudinary.com/x/image/upload/c_fill,w_48,h_48,f_auto,q_auto/v1/a.png",
    );
  });
  it("leaves other addresses alone", () => {
    expect(thumbnailUrl("https://images.example/a.png")).toBe(
      "https://images.example/a.png",
    );
    expect(thumbnailUrl("/local.png")).toBe("/local.png");
  });
});

describe("gallery images", () => {
  const url =
    "https://res.cloudinary.com/x/image/upload/f_auto,q_auto/v1/a.webp";
  it("resizes without enlarging, replacing the delivery options already there", () => {
    expect(resizedUrl(url, 800)).toBe(
      "https://res.cloudinary.com/x/image/upload/c_limit,w_800,f_auto,q_auto/v1/a.webp",
    );
  });
  it("gives a srcset at every width, the largest as the src", () => {
    const image = responsiveImage(url, [1200, 480]);
    expect(image.srcSet).toBe(
      "https://res.cloudinary.com/x/image/upload/c_limit,w_480,f_auto,q_auto/v1/a.webp 480w, https://res.cloudinary.com/x/image/upload/c_limit,w_1200,f_auto,q_auto/v1/a.webp 1200w",
    );
    expect(image.src).toContain("w_1200");
  });
  it("leaves other addresses alone and has no placeholder for them", () => {
    expect(resizedUrl("https://x.test/a.png", 800)).toBe(
      "https://x.test/a.png",
    );
    expect(responsiveImage("https://x.test/a.png", [480, 800])).toEqual({
      src: "https://x.test/a.png",
      srcSet: undefined,
    });
    expect(placeholderUrl("https://x.test/a.png")).toBeNull();
    expect(placeholderUrl(url)).toContain("w_24,e_blur:200");
  });
});
