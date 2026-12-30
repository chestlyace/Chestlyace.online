import type { CSSProperties } from "react";
import type { Print as PrintData } from "@/lib/darkroom/data";
import { toneOf } from "@/lib/darkroom/tone";

/** How large the message is set, by its length: a short one fills the frame. */
const sizeOf = (text: string) =>
  text.length <= 24
    ? "xl"
    : text.length <= 60
      ? "l"
      : text.length <= 130
        ? "m"
        : "s";

// One answer as a print on the line (design.md §13.92): the message fills the frame, the
// answer is handwritten under it. Black and red under the red light, in its own colour with
// the light on.
export function Print({
  print,
  first = false,
}: {
  print: PrintData;
  /** The print its own address opens on: larger, and it develops on arrival. */
  first?: boolean;
}) {
  const Text = first ? "h1" : "h3";
  return (
    <article
      className={first ? "dr-print dr-print-first" : "dr-print"}
      style={{ "--tone": toneOf(print.code) } as CSSProperties}
    >
      <i className="dr-peg" aria-hidden="true" />
      <i className="dr-peg dr-peg-b" aria-hidden="true" />
      <div className="dr-frame" data-size={sizeOf(print.text)}>
        <Text>{print.text}</Text>
      </div>
      <p className="dr-answer">{print.answer}</p>
    </article>
  );
}
