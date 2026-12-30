import { printPhoto } from "@/lib/darkroom/photo";
import type { Print as PrintData } from "@/lib/darkroom/data";

// One answer as a photo print on the line (design.md §13.92): the message on the photo,
// the answer handwritten under it. Greyscale and red under the red light, in colour with
// the light on. With no photo, the frame stays dark.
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
    <article className={first ? "dr-print dr-print-first" : "dr-print"}>
      <i className="dr-peg" aria-hidden="true" />
      <i className="dr-peg dr-peg-b" aria-hidden="true" />
      <div className="dr-pic">
        {print.photoUrl && (
          // The photo is the owner's own background for the answer, not information.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={printPhoto(print.photoUrl, 640, 560)}
            alt=""
            width={640}
            height={560}
            loading={first ? "eager" : "lazy"}
            decoding="async"
          />
        )}
        <Text>{print.text}</Text>
      </div>
      <p className="dr-answer">{print.answer}</p>
    </article>
  );
}
