"use client";

import { useEffect, useRef, useState } from "react";

const NEAR = "300px";

// A frame's picture (design.md §13.86), asked for when the frame is near the screen. The
// browser's own lazy loading starts so early that a phone took the whole wall with the
// opening.
export function WallPicture({
  position,
  ...source
}: {
  src: string;
  srcSet: string;
  sizes: string;
  /** Where the focus point is, as an `object-position`. */
  position: string;
}) {
  const frame = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: NEAR },
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const picture = (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, cut to the frame
    <img
      {...source}
      alt=""
      width={240}
      height={240}
      decoding="async"
      className="film-picture size-full object-cover"
      style={{ objectPosition: position }}
    />
  );
  return (
    <span ref={frame} className="block aspect-square w-full bg-[#262626]">
      {near ? picture : <noscript>{picture}</noscript>}
    </span>
  );
}
