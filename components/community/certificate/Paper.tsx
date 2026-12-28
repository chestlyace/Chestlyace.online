"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { resizedUrl } from "@/lib/cloudinary";
import { pencil, type CertificateView } from "@/lib/community/certificate";
import { CERTIFICATE_WIDTHS } from "@/lib/community/imageWidths";
import { usePrefersReducedMotion } from "@/lib/media";

export type PaperPicture = Pick<
  CertificateView,
  "url" | "width" | "height" | "alt" | "word"
>;

/** The pencil's circle around the word, over a picture of the paper. */
export function Pencil({
  word,
  paper,
}: {
  word: NonNullable<PaperPicture["word"]>;
  paper: { width: number; height: number };
}) {
  const { left, top, width, height, viewBox, path } = pencil(word, paper);
  const percent = (share: number) => `${share * 100}%`;
  return (
    <svg
      aria-hidden="true"
      viewBox={viewBox}
      preserveAspectRatio="none"
      className="paper-pen absolute overflow-visible fill-none stroke-[#d8412b] [stroke-linecap:round] [stroke-width:0.7]"
      style={{
        left: percent(left),
        top: percent(top),
        width: percent(width),
        height: percent(height),
      }}
    >
      <path d={path} pathLength={1} />
    </svg>
  );
}

// A certificate (design.md §13.88), whole, as wide as what holds it: grey, then once it is
// lit its colour opens from the circled word and the pencil goes round it.
export function Paper({
  picture,
  sizes,
  wanted = true,
  lit,
}: {
  picture: PaperPicture;
  sizes: string;
  /** Its picture may load. */
  wanted?: boolean;
  /** It has come into view. */
  lit: boolean;
}) {
  const { url, width, height, alt, word } = picture;
  const still = usePrefersReducedMotion();
  const image = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    // Loaded before React was listening.
    if (wanted && image.current?.complete && image.current.naturalWidth > 0)
      setLoaded(true);
  }, [wanted]);

  const [small, middle] = CERTIFICATE_WIDTHS;
  // The same attributes for the grey and the colour copy: the browser takes one file.
  const source = {
    sizes,
    srcSet: CERTIFICATE_WIDTHS.map(
      (size) => `${resizedUrl(url, size)} ${size}w`,
    ).join(", "),
    src: resizedUrl(url, wanted ? middle : small),
    draggable: false,
  };
  const on = lit && loaded;
  const at = word ?? { x: 0.5, y: 0.5 };
  return (
    <span
      data-lit={on || undefined}
      className="paper"
      style={
        {
          aspectRatio: width / height,
          "--focus": `${at.x * 100}% ${at.y * 100}%`,
        } as CSSProperties
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized */}
      <img
        ref={image}
        {...(wanted && source)}
        alt={alt}
        draggable={false}
        onLoad={() => setLoaded(true)}
        className="paper-picture"
      />
      {!wanted && (
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized */}
          <img {...source} alt="" loading="lazy" />
        </noscript>
      )}
      {on && !still && (
        // eslint-disable-next-line @next/next/no-img-element -- the file under it
        <img {...source} alt="" aria-hidden="true" className="paper-colour" />
      )}
      {word && <Pencil word={word} paper={picture} />}
    </span>
  );
}
