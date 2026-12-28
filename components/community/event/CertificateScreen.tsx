"use client";

import type { CSSProperties } from "react";
import type { CertificateView } from "@/lib/community/certificate";
import type { CertificateWords } from "../certificate/LargeCertificate";
import { Paper } from "../certificate/Paper";
import type { PictureState } from "./PhotoScreens";
import { Line, Tag } from "./parts";

// The event's certificate, the last screen before the end (design.md §13.88).
export function CertificateScreen({
  certificate,
  words,
  state,
  onLarge,
}: {
  certificate: CertificateView;
  words: CertificateWords;
  state: Pick<PictureState, "seen" | "wanted">;
  onLarge: (opener: HTMLElement) => void;
}) {
  const { title, facts, width, height } = certificate;
  return (
    <div
      className="certificate-screen"
      style={{ "--ratio": width / height } as CSSProperties}
    >
      {/* The button under the words does the same for the keyboard. */}
      <button
        type="button"
        tabIndex={-1}
        onClick={(event) => onLarge(event.currentTarget)}
        className="certificate-stand"
      >
        <Paper
          picture={certificate}
          sizes="(min-width: 760px) 56vw, 92vw"
          wanted={state.wanted}
          lit={state.seen}
        />
        <span aria-hidden="true" className="certificate-lock" />
      </button>
      <div className="certificate-words">
        <Tag>{words.name}</Tag>
        <h2 className="max-w-full font-display text-[clamp(38px,10.5cqw,84px)] leading-[0.88] break-words uppercase min-[760px]:text-[clamp(46px,5.6cqw,84px)]">
          {title}
        </h2>
        {facts && <Line>{facts}</Line>}
        <button
          type="button"
          onClick={(event) => onLarge(event.currentTarget)}
          className="pill mt-1.5 bg-sun text-ink"
        >
          {words.readLarge}
        </button>
      </div>
    </div>
  );
}
