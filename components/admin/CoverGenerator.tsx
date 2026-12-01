"use client";

import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/shared/Button";
import { SkeletonBlock } from "@/components/shared/Skeleton";
import { isGeneratedArt } from "@/lib/covers/templates";

type Status =
  | { state: "unknown" }
  | { state: "off" }
  | { state: "ready"; limit: number; left: number };

type Run =
  | { state: "idle" }
  | { state: "generating" }
  | { state: "result"; url: string }
  | { state: "filtered" }
  | { state: "failed" }
  | { state: "limit"; limit: number };

/** The English values the art is made from (design.md §13.74). */
export type ArtTopic = { title: string; description: string; tags: string[] };

// The cover generator (design.md §13.73, D95): Generate (Regenerate once the field
// holds generated art), then Keep, Regenerate or Discard. Nothing changes in the entry
// until Keep, which fills the field as an upload would.
export function CoverGenerator({
  kind,
  id,
  topic,
  value,
  onKeep,
  emptyHint,
}: {
  kind: "post" | "project";
  id?: number;
  topic: ArtTopic;
  /** The field's current image address. */
  value: string;
  onKeep: (url: string) => void;
  /** A line shown while the field is empty. */
  emptyHint?: string;
}) {
  const [status, setStatus] = useState<Status>({ state: "unknown" });
  const [run, setRun] = useState<Run>({ state: "idle" });
  const [announce, setAnnounce] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/admin/covers/generate")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { configured?: boolean; limit?: number; left?: number }) => {
        if (!live || !body) return;
        setStatus(
          body.configured
            ? { state: "ready", limit: body.limit ?? 0, left: body.left ?? 0 }
            : { state: "off" },
        );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  async function generate() {
    setRun({ state: "generating" });
    setAnnounce("Generating an image");
    try {
      const response = await fetch("/api/admin/covers/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id, ...topic }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
        limit?: number;
      };
      if (response.ok && body.url) {
        setRun({ state: "result", url: body.url });
        setAnnounce("Image ready");
        setStatus((now) =>
          now.state === "ready"
            ? { ...now, left: Math.max(0, now.left - 1) }
            : now,
        );
        return;
      }
      if (body.error === "not-configured") setStatus({ state: "off" });
      const next: Run =
        body.error === "filtered"
          ? { state: "filtered" }
          : body.error === "limit"
            ? { state: "limit", limit: body.limit ?? 0 }
            : { state: "failed" };
      setRun(next);
      setAnnounce(message(next) ?? "");
    } catch {
      setRun({ state: "failed" });
      setAnnounce(message({ state: "failed" }) ?? "");
    }
  }

  const generating = run.state === "generating";
  const off = status.state === "off";
  const usedUp =
    run.state === "limit" || (status.state === "ready" && status.left === 0);
  const limit =
    run.state === "limit"
      ? run.limit
      : status.state === "ready"
        ? status.limit
        : 0;
  // The button shows while the field is empty, and reads Regenerate over generated art.
  const showButton =
    run.state !== "result" && (!value.trim() || isGeneratedArt(value));
  const error = message(run);

  return (
    <div className="grid gap-3">
      {showButton && (
        <div>
          <Button
            variant="secondary"
            size="sm"
            magnetic={false}
            loading={generating}
            disabled={generating || off || usedUp}
            onClick={generate}
          >
            <Sparkles aria-hidden="true" />
            {generating
              ? "Generating…"
              : value.trim()
                ? "Regenerate"
                : kind === "post"
                  ? "Generate cover"
                  : "Generate image"}
          </Button>
        </div>
      )}

      {emptyHint && !value.trim() && run.state !== "result" && (
        <p className="text-sm text-muted">{emptyHint}</p>
      )}
      {off && showButton && (
        <p className="text-sm text-muted">
          Image generation isn&apos;t set up (no Stability key).
        </p>
      )}
      {!off && usedUp && showButton && (
        <p className="text-sm text-muted">
          The limit of {limit} images a day is used up. Try again later.
        </p>
      )}

      {generating && (
        <SkeletonBlock className="aspect-video w-full max-w-[360px]" />
      )}

      {run.state === "result" && (
        <div className="grid gap-3 motion-safe:animate-[hero-fade-in_200ms_ease-out]">
          {/* A Cloudinary address that isn't saved yet: shown as it is. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={run.url}
            alt=""
            width={360}
            height={203}
            className="aspect-video w-full max-w-[360px] rounded-md bg-surface object-cover"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              magnetic={false}
              onClick={() => {
                onKeep(run.url);
                setRun({ state: "idle" });
              }}
            >
              Keep
            </Button>
            <Button
              variant="secondary"
              size="sm"
              magnetic={false}
              disabled={usedUp}
              onClick={generate}
            >
              Regenerate
            </Button>
            <Button
              variant="ghost"
              size="sm"
              magnetic={false}
              onClick={() => setRun({ state: "idle" })}
            >
              Discard
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p className="text-sm text-danger">
          {error}{" "}
          {run.state === "failed" && (
            <button
              type="button"
              onClick={generate}
              className="font-medium underline underline-offset-2"
            >
              Try again
            </button>
          )}
        </p>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );
}

function message(run: Run): string | null {
  if (run.state === "filtered")
    return "The image model refused this one. Try again, or change the title or tags.";
  if (run.state === "failed") return "Couldn't make an image.";
  return null;
}
