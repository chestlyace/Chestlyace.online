"use client";

import { Eraser } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Pencil } from "@/components/community/certificate/Paper";
import { Button } from "@/components/shared/Button";
import {
  coveredFile,
  drawCertificate,
  type Cover,
} from "@/lib/admin/certificateFile";
import {
  WORD_SIZE,
  withCertificatePicture,
  type CertificateForm,
  type WordPlace,
} from "@/lib/admin/communityForm";
import { resizedUrl } from "@/lib/cloudinary";
import {
  clampShare,
  movedByKey,
  pointText,
  type Point,
} from "@/lib/community/focus";
import { Dropzone } from "../BulkUpload";
import { AddButton } from "../blog/formParts";
import { CoverDialog } from "./CoverDialog";
import { Field, type Problems } from "./editorParts";
import { useCommunityUploads } from "./uploads";

// An event's certificate (design.md §14.31): a picture or a PDF is opened here in the
// browser, what is private on it is covered, and that new picture alone is uploaded.

const ACCEPT = "image/*,.pdf,application/pdf";
const NOT_OPENED =
  "That file would not open here. A screenshot of the certificate works too.";

type Change = (
  change: (certificate: CertificateForm | null) => CertificateForm | null,
) => void;

export function CertificateField({
  certificate,
  onCertificate,
  errors,
}: {
  certificate: CertificateForm | null;
  onCertificate: Change;
  errors: Problems;
}) {
  const uploads = useCommunityUploads((size) =>
    onCertificate((now) => withCertificatePicture(now, size)),
  );
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
  const chooser = useRef<HTMLInputElement>(null);

  const open = async ([file]: File[]) => {
    if (!file || opening) return;
    for (const job of uploads.jobs) if (job.error) uploads.dismiss(job.id);
    setFailed(false);
    setOpening(true);
    try {
      setCanvas(await drawCertificate(file));
    } catch {
      setFailed(true);
    }
    setOpening(false);
  };
  const use = async (covers: Cover[]) => {
    const drawn = canvas!;
    setCanvas(null);
    try {
      uploads.add([await coveredFile(drawn, covers)]);
    } catch {
      setFailed(true);
    }
  };

  const set = (change: Partial<CertificateForm>) =>
    onCertificate((now) => now && { ...now, ...change });
  const text = (
    name: "title" | "as" | "issuer" | "date",
    label: string,
    max: number,
    placeholder: string,
    helper?: string,
  ) =>
    certificate && (
      <Field
        type="text"
        name={`certificate.${name}`}
        label={label}
        max={max}
        optional={name !== "title"}
        placeholder={placeholder}
        helper={helper}
        value={certificate[name]}
        errors={errors}
        onChange={(value: string) => set({ [name]: value })}
      />
    );
  const busy = opening || uploads.jobs.some((job) => !job.error);

  return (
    <>
      {certificate && (
        <WordControl
          certificate={certificate}
          onWord={(word) => set({ word })}
        />
      )}
      <div className="grid gap-3">
        {certificate && (
          <>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                magnetic={false}
                loading={busy}
                onClick={() => chooser.current?.click()}
              >
                Choose the file again
              </Button>
              <Button
                variant="ghost"
                size="sm"
                magnetic={false}
                onClick={() => onCertificate(() => null)}
              >
                Remove the certificate
              </Button>
            </div>
            <input
              ref={chooser}
              type="file"
              accept={ACCEPT}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
              onChange={(event) => {
                void open(Array.from(event.target.files ?? []));
                event.target.value = "";
              }}
            />
            <p className="text-sm text-muted">
              To change a cover, choose the file again: the original isn’t kept.
            </p>
          </>
        )}
        {(!certificate || uploads.jobs.length > 0) && (
          <Dropzone
            use="community"
            multiple={false}
            label="certificate"
            accept={ACCEPT}
            what="a picture or a PDF"
            hint="It opens here first. Nothing is uploaded until you have covered what is private."
            disabled={busy}
            onFiles={open}
            jobs={uploads.jobs}
            onDismiss={uploads.dismiss}
          />
        )}
        <p role="status" className="text-sm text-muted empty:hidden">
          {opening && "Opening it…"}
        </p>
        {failed && (
          <p role="alert" className="text-sm text-danger">
            {NOT_OPENED}
          </p>
        )}
      </div>
      {certificate && (
        <>
          {text(
            "title",
            "Title on it",
            60,
            "Certificate of Participation",
            "As it is printed.",
          )}
          {text(
            "as",
            "What it says I was",
            30,
            "volunteer",
            "The certificate’s own word, in lower case. It can differ from the ribbon.",
          )}
          {text("issuer", "Given by", 80, "The organisers’ name")}
          {text("date", "Date", 30, "October 2026")}
          <Field
            type="switch"
            name="certificate.shown"
            label="Show it on the site"
            helper="Off keeps it here, and nothing on the site says there is one."
            value={certificate.shown}
            errors={errors}
            onChange={(shown: boolean) => set({ shown })}
          />
        </>
      )}
      {canvas && (
        <CoverDialog
          canvas={canvas}
          onUse={use}
          onClose={() => setCanvas(null)}
        />
      )}
    </>
  );
}

/** Tap the word the pencil goes round, and say how large it is. */
function WordControl({
  certificate,
  onWord,
}: {
  certificate: CertificateForm;
  onWord: (word: WordPlace | null) => void;
}) {
  const slider = useId();
  const { word, width, height } = certificate;
  const at = word ?? { x: 0.5, y: 0.5 };
  // A line of print is about a third as high as "Volunteer" is wide.
  const size = word ?? {
    width: WORD_SIZE.usual,
    height: clampShare((WORD_SIZE.usual * 0.25 * width) / height),
  };
  const put = ({ x, y }: Point) =>
    onWord({ x, y, width: size.width, height: size.height });
  return (
    <div className="grid gap-3">
      <p className="text-sm font-medium text-foreground">
        The word to circle{" "}
        <span className="font-normal text-muted">(optional)</span>
      </p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Place of the circled word"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(at.x * 100)}
        aria-valuetext={word ? pointText(word) : "No word circled"}
        onKeyDown={(event) => {
          const next = movedByKey(at, event.key, event.shiftKey);
          if (!next) return;
          event.preventDefault();
          put(next);
        }}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          put({
            x: clampShare((event.clientX - box.left) / box.width),
            y: clampShare((event.clientY - box.top) / box.height),
          });
        }}
        className="relative w-fit max-w-full cursor-crosshair touch-manipulation overflow-hidden rounded-sm bg-surface"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized */}
        <img
          src={resizedUrl(certificate.url, 1100)}
          width={width}
          height={height}
          alt=""
          draggable={false}
          className="block h-auto max-h-[70vh] w-auto max-w-full"
        />
        {word && <Pencil word={word} paper={certificate} />}
      </div>
      <p className="text-sm text-muted">
        Tap it, usually “Volunteer”, or use the arrow keys. The colour opens
        from there and a pencil goes round it.
      </p>
      {word && (
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-48 flex-1">
            <label
              htmlFor={slider}
              className="text-sm font-medium text-foreground"
            >
              How big the word is
            </label>
            <input
              id={slider}
              type="range"
              min={WORD_SIZE.min * 100}
              max={WORD_SIZE.max * 100}
              step={0.5}
              value={word.width * 100}
              aria-valuetext={`${Math.round(word.width * 100)}% of the picture’s width`}
              onChange={(event) => {
                const next = Number(event.target.value) / 100;
                onWord({
                  ...word,
                  width: next,
                  height: clampShare((word.height * next) / word.width),
                });
              }}
              className="block h-11 w-full max-w-md cursor-pointer accent-primary"
            />
          </div>
          <AddButton
            icon={<Eraser className="size-4" aria-hidden="true" />}
            onClick={() => onWord(null)}
          >
            Remove the circle
          </AddButton>
        </div>
      )}
    </div>
  );
}
