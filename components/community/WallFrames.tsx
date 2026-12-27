"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A thin band across the middle of the screen: one row of frames is in it. */
const MIDDLE = "-42% 0px -50%";

// The wall's frames (design.md §13.86). They are grey until you point at one, so without a
// mouse the row crossing the middle of the screen takes its colour instead.
export function WallFrames({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(hover: none)").matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries)
          target.toggleAttribute("data-lit", isIntersecting);
      },
      { rootMargin: MIDDLE },
    );
    for (const frame of list.current!.querySelectorAll(".film-frame"))
      observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  return (
    <ul ref={list} role="list" className={className}>
      {children}
    </ul>
  );
}
