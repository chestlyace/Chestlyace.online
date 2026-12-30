"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/shared/Button";
import { FormField, fieldControl } from "@/components/shared/FormField";
import { cn } from "@/lib/cn";
import type { AdminMessage } from "@/lib/darkroom/data";
import { CARD, cardPath, cardVersion } from "@/lib/darkroom/cardVersion";
import { LANGS, LANG_NAMES, localizedPath, type Lang } from "@/lib/i18n";
import { SITES, siteUrl } from "@/lib/sites";
import { useToast } from "../Toast";
import { StatusCanvas, type StatusCopy } from "./StatusCanvas";

const FILE_TYPE = "image/jpeg";

/** Whether this phone can hand a picture to another app (WhatsApp among them). */
const canShareFiles = () => {
  try {
    const file = new File([""], "status.jpg", { type: FILE_TYPE });
    return Boolean(navigator.canShare?.({ files: [file] }));
  } catch {
    return false;
  }
};
const never = () => () => {};

// Sharing to a status (design.md §14.34): the picture to post, then the link with the card
// it shows. The picture is made here, on the phone.
export function ShareBoard({
  answered,
  start,
  copy,
}: {
  answered: AdminMessage[];
  start: number | null;
  copy: Record<Lang, StatusCopy>;
}) {
  const id = useId();
  const toast = useToast();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [chosen, setChosen] = useState(start);
  const [lang, setLang] = useState<Lang>("en");
  const [photoMissing, setPhotoMissing] = useState(false);
  const shares = useSyncExternalStore(never, canShareFiles, () => false);
  const message = answered.find((one) => one.id === chosen);
  const onPage = message?.isPublic ? message : null;
  const path = onPage ? `/${onPage.code}` : "/";
  const link = siteUrl("darkroom", localizedPath(path, lang));
  const card = siteUrl("darkroom", localizedPath(cardPath(onPage), lang));
  const version = cardVersion(
    onPage && { ...onPage, answer: onPage.answer ?? "" },
  );

  const picture = () =>
    new Promise<File | null>((resolve) => {
      try {
        canvas.current?.toBlob(
          (blob) =>
            resolve(
              blob && new File([blob], "darkroom.jpg", { type: FILE_TYPE }),
            ),
          FILE_TYPE,
          0.92,
        );
      } catch {
        resolve(null);
      }
    });

  const save = async () => {
    const file = await picture();
    if (!file) return toast.error("Couldn't make the picture. Try again.");
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const share = async () => {
    const file = await picture();
    if (!file) return toast.error("Couldn't make the picture. Try again.");
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if ((error as Error).name !== "AbortError")
        toast.error("Couldn't open sharing. Save the picture instead.");
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied.");
    } catch {
      toast.error("Couldn't copy it. Press and hold the link instead.");
    }
  };

  return (
    <>
      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <FormField id={`${id}-what`} label="What to share">
          <select
            id={`${id}-what`}
            value={chosen ?? ""}
            onChange={(event) =>
              setChosen(event.target.value ? Number(event.target.value) : null)
            }
            className={cn(fieldControl, "h-12 truncate px-4")}
          >
            <option value="">An invitation to write to you</option>
            {answered.map((one) => (
              <option key={one.id} value={one.id}>
                {one.text.length > 60 ? `${one.text.slice(0, 57)}…` : one.text}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id={`${id}-lang`} label="Language around it">
          <select
            id={`${id}-lang`}
            value={lang}
            onChange={(event) => setLang(event.target.value as Lang)}
            className={cn(fieldControl, "h-12 px-4")}
          >
            {LANGS.map((code) => (
              <option key={code} value={code}>
                {LANG_NAMES[code]}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <div className="grid items-start gap-10 md:grid-cols-2">
        <section aria-labelledby={`${id}-picture`}>
          <h2 id={`${id}-picture`} className="text-h3">
            1. The picture
          </h2>
          <StatusCanvas
            copy={copy[lang]}
            answer={
              message && {
                text: message.text,
                answer: message.answer ?? "",
                photoUrl: message.photoUrl,
              }
            }
            canvas={canvas}
            onPhotoMissing={setPhotoMissing}
            className="mt-4 max-w-[300px]"
          />
          {photoMissing && (
            <p role="alert" className="mt-3 text-sm text-danger">
              Your photo didn&apos;t load, so the frame is plain. Reload the
              page to try again.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            {shares && (
              <Button magnetic={false} onClick={share}>
                Share picture
              </Button>
            )}
            <Button
              variant={shares ? "secondary" : "primary"}
              magnetic={false}
              onClick={save}
            >
              Save picture
            </Button>
          </div>
        </section>

        <section aria-labelledby={`${id}-link`} className="min-w-0">
          <h2 id={`${id}-link`} className="text-h3">
            2. The link
          </h2>
          <p className="mt-2 text-body text-muted">
            {message && !onPage
              ? "This answer isn't on your page, so the link opens the writing page."
              : "Paste it as a text status. This is the card it shows."}
          </p>
          <div className="mt-4 max-w-[420px] overflow-hidden rounded-lg bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={`${card}${version}`}
              src={`${card}${card.includes("?") ? "&" : "?"}v=${version}`}
              alt="The link's preview card"
              width={CARD.width}
              height={CARD.height}
              className="h-auto w-full"
            />
            <p className="px-4 pt-3 font-medium wrap-anywhere text-foreground">
              {onPage?.text ??
                `${copy[lang].words.titleTop} ${copy[lang].words.titleBottom}`}
            </p>
            <p className="px-4 pb-4 text-sm text-muted">
              {SITES.darkroom.host}
            </p>
          </div>
          <p className="mt-4 text-body wrap-anywhere text-foreground select-all">
            {link}
          </p>
          <Button className="mt-4" magnetic={false} onClick={copyLink}>
            Copy link
          </Button>
        </section>
      </div>
    </>
  );
}
