"use client";

import { useEffect, useRef, type RefObject } from "react";
import {
  STATUS,
  drawStatus,
  loadStatusFonts,
  loadStatusPhoto,
  type StatusPicture,
  type StatusWords,
} from "@/lib/darkroom/picture";
import { SITES } from "@/lib/sites";
import { cn } from "@/lib/cn";

/** What the pictures say in one language. */
export type StatusCopy = { words: StatusWords; line: string };

// The status picture as it will be saved (design.md §13.93), redrawn as its words change.
export function StatusCanvas({
  copy,
  answer,
  canvas,
  onPhotoMissing,
  className,
}: {
  copy: StatusCopy;
  answer?: StatusPicture["answer"];
  canvas?: RefObject<HTMLCanvasElement | null>;
  /** The photo didn't load, so the picture has a plain dark frame. */
  onPhotoMissing?: (missing: boolean) => void;
  className?: string;
}) {
  const own = useRef<HTMLCanvasElement>(null);
  const target = canvas ?? own;
  const { words, line } = copy;
  const text = answer?.text;
  const reply = answer?.answer;
  const photoUrl = answer?.photoUrl ?? null;

  useEffect(() => {
    const element = target.current;
    if (!element) return;
    let current = true;
    void Promise.all([
      loadStatusFonts(element),
      photoUrl ? loadStatusPhoto(photoUrl) : null,
    ]).then(([fonts, photo]) => {
      const context = element.getContext("2d");
      if (!current || !context) return;
      drawStatus(
        context,
        {
          words,
          line,
          address: SITES.darkroom.host,
          answer:
            text === undefined
              ? undefined
              : { text, answer: reply ?? "", photoUrl },
        },
        fonts,
        photo,
      );
      onPhotoMissing?.(photoUrl !== null && !photo);
    });
    return () => {
      current = false;
    };
  }, [target, words, line, text, reply, photoUrl, onPhotoMissing]);

  return (
    <canvas
      ref={target}
      width={STATUS.width}
      height={STATUS.height}
      role="img"
      aria-label={
        answer
          ? "Your answer as a status picture"
          : "Your invitation as a status picture"
      }
      className={cn("aspect-[9/16] w-full rounded-lg bg-tile", className)}
    />
  );
}
