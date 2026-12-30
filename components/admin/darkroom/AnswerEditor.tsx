"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useId, useRef, useState } from "react";
import { Button } from "@/components/shared/Button";
import { FormField, fieldControl } from "@/components/shared/FormField";
import { cn } from "@/lib/cn";
import type { AdminMessage } from "@/lib/darkroom/data";
import { DARKROOM_LIMITS } from "@/lib/darkroom/limits";
import { Switch } from "../Switch";
import { useToast } from "../Toast";
import { useUnsavedChanges, useUnsavedGuard } from "../UnsavedGuard";
import { PhotoPicker, type PhotoGroup } from "./PhotoPicker";
import { StatusCanvas, type StatusCopy } from "./StatusCanvas";
import { send } from "./send";

// Answering a message (design.md §14.34): the words, a photo behind them, whether it goes
// on the page (off until the owner says so), and the picture it makes.
export function AnswerEditor({
  message,
  groups,
  startPhoto,
  copy,
}: {
  message: AdminMessage;
  groups: PhotoGroup[];
  startPhoto: string | null;
  copy: StatusCopy;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const guard = useUnsavedGuard();
  const field = useRef<HTMLTextAreaElement>(null);
  const [answer, setAnswer] = useState(message.answer ?? "");
  const [photoUrl, setPhotoUrl] = useState(startPhoto);
  const [isPublic, setIsPublic] = useState(message.isPublic);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drawn = useDeferredValue(answer.trim());

  useUnsavedChanges(
    !saving &&
      (answer !== (message.answer ?? "") ||
        photoUrl !== startPhoto ||
        isPublic !== message.isPublic),
  );

  const save = async (then: "messages" | "share") => {
    if (saving) return;
    if (!answer.trim()) {
      setError("Write an answer first.");
      field.current?.focus();
      return;
    }
    setSaving(true);
    const result = await send(`messages/${message.id}`, "PATCH", {
      do: "answer",
      answer,
      photoUrl,
      isPublic,
    });
    if (result?.status !== 200) {
      setSaving(false);
      return toast.error("Couldn't save that. Try again.");
    }
    guard?.clear();
    toast.success(
      isPublic ? "Saved, and it's on your page." : "Saved. Not on your page.",
    );
    router.push(
      then === "share"
        ? `/darkroom/share?message=${message.id}`
        : "/darkroom/messages",
    );
    router.refresh();
  };

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,260px)]">
      <div className="grid min-w-0 content-start gap-6">
        <p className="rounded-lg bg-surface p-4 text-body wrap-anywhere whitespace-pre-wrap text-foreground">
          {message.text}
        </p>
        <FormField
          id={id}
          label="Your answer"
          error={error}
          helper={`${answer.length} / ${DARKROOM_LIMITS.answer}`}
        >
          <textarea
            ref={field}
            id={id}
            rows={4}
            value={answer}
            maxLength={DARKROOM_LIMITS.answer}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : `${id}-help`}
            onChange={(event) => {
              setAnswer(event.target.value);
              setError(null);
            }}
            className={cn(fieldControl, "resize-y px-4 py-3")}
          />
        </FormField>
        <PhotoPicker groups={groups} value={photoUrl} onChange={setPhotoUrl} />
        <div className="flex items-start justify-between gap-6 rounded-lg bg-surface p-4">
          <div>
            <p className="font-medium text-foreground">Show it on my page</p>
            <p className="mt-0.5 text-sm text-muted">
              Off keeps it off the page, even if you share the picture.
            </p>
          </div>
          <Switch
            checked={isPublic}
            onChange={setIsPublic}
            label="Show it on my page"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            magnetic={false}
            loading={saving}
            onClick={() => save("messages")}
          >
            Save
          </Button>
          <Button
            variant="secondary"
            magnetic={false}
            disabled={saving}
            onClick={() => save("share")}
          >
            Save and share
          </Button>
        </div>
      </div>
      <StatusCanvas
        copy={copy}
        answer={{
          text: message.text,
          answer: drawn || "Your answer goes here",
          photoUrl,
        }}
        className="mx-auto max-w-[260px] self-start md:sticky md:top-24"
      />
    </div>
  );
}
