"use client";

import { useRef, useState } from "react";
import { useReveal } from "@/components/blog/blocks/useReveal";
import { placeholderUrl, responsiveImage } from "@/lib/cloudinary";
import { PICTURE_TILE_WIDTHS } from "@/lib/creatives/eventImageWidths";
import { tileRatio } from "@/lib/creatives/gallery";
import type { PublicEvent } from "@/lib/creatives/data";
import { PictureLightbox } from "./PictureLightbox";
import { useMasonry } from "./useMasonry";
import { useCreativesText } from "@/components/creatives/useCreativesText";
import { format } from "@/lib/i18n/format";

type Picture = PublicEvent["images"][number];

// The tile's real width: one column with the 16px gutters on a phone, two with the
// 24px gutters, then three in the 8 of 12 columns beside the sidebar (40px gaps,
// 32px gutters), which stop growing with the 1280px container.
const SIZES =
  "(min-width: 1344px) 272px, (min-width: 1024px) calc(22.2vw - 27px), (min-width: 640px) calc(50vw - 30px), calc(100vw - 32px)";
/** The first row (up to three columns) loads at once (§13.51's shared rules). */
const EAGER = 3;

function PictureTile({
  picture,
  index,
  span,
  inlinePlaceholder,
  onOpen,
}: {
  picture: Picture;
  index: number;
  span: number | null;
  /** The blur as a `data:` address, when the page could fetch it. */
  inlinePlaceholder: string | undefined;
  onOpen: (index: number, from: DOMRect) => void;
}) {
  const t = useCreativesText();
  const root = useRef<HTMLLIElement>(null);
  useReveal(root);
  const image = responsiveImage(picture.url, PICTURE_TILE_WIDTHS);
  const placeholder = inlinePlaceholder ?? placeholderUrl(picture.url);
  return (
    <li
      ref={root}
      data-picture={index}
      style={span ? { gridRowEnd: `span ${span}` } : undefined}
      className="pb-3 transition-[opacity,translate] duration-700 ease-out data-[phase=armed]:translate-y-6 data-[phase=armed]:opacity-0"
    >
      <button
        type="button"
        aria-label={`${format(t.openPicture, { n: index + 1 })}${picture.alt ? `: ${picture.alt}` : ""}`}
        onClick={(click) =>
          onOpen(index, click.currentTarget.getBoundingClientRect())
        }
        style={{
          aspectRatio: String(tileRatio(picture.width, picture.height)),
          backgroundImage: placeholder ? `url(${placeholder})` : undefined,
          backgroundSize: "cover",
        }}
        className="group relative block w-full cursor-zoom-in overflow-hidden bg-tile outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:scale-[0.985] [transition:scale_120ms_ease-out]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, sized by srcset */}
        <img
          src={image.src}
          srcSet={image.srcSet}
          sizes={SIZES}
          width={picture.width}
          height={picture.height}
          alt=""
          loading={index < EAGER ? "eager" : "lazy"}
          decoding="async"
          className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out motion-reduce:transition-none [@media(hover:hover)]:group-hover:scale-[1.03]"
        />
      </button>
    </li>
  );
}

// The event's selected pictures (design.md §14.23): the masonry of §13.51 without
// titles, and a lightbox through them with their captions. `placeholders` holds the
// blurs the page inlined, by picture address.
export function EventPictures({
  event,
  placeholders = {},
}: {
  event: PublicEvent;
  placeholders?: Record<string, string>;
}) {
  const t = useCreativesText();
  const pictures = event.images;
  const { grid, spans, ready, style } = useMasonry(pictures);
  const [open, setOpen] = useState<number | null>(null);
  const [origin, setOrigin] = useState<DOMRect | null>(null);
  if (pictures.length === 0) return null;

  return (
    <>
      <div ref={grid}>
        <ul
          aria-label={format(t.picturesFrom, { title: event.title })}
          className={
            ready
              ? "grid grid-flow-dense items-start"
              : "grid grid-cols-1 items-start gap-x-3 sm:grid-cols-2 lg:grid-cols-3"
          }
          style={style}
        >
          {pictures.map((picture, index) => (
            <PictureTile
              key={picture.url}
              picture={picture}
              index={index}
              span={spans[index]}
              inlinePlaceholder={placeholders[picture.url]}
              onOpen={(i, from) => {
                setOrigin(from);
                setOpen(i);
              }}
            />
          ))}
        </ul>
      </div>
      {open !== null && (
        <PictureLightbox
          title={event.title}
          pictures={pictures}
          index={open}
          origin={origin}
          onStep={(i) => {
            setOrigin(null);
            setOpen(i);
          }}
          onClose={() => {
            setOrigin(null);
            setOpen(null);
          }}
        />
      )}
    </>
  );
}
