"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/shared/Button";
import { Tag } from "@/components/shared/Tag";
import { fullDate, relativeTime } from "@/lib/blog/relativeTime";
import { cn } from "@/lib/cn";
import type { AdminMessage, Change, Folder } from "@/lib/darkroom/data";
import { useConfirm } from "../ConfirmDialog";
import { Switch } from "../Switch";
import { useToast } from "../Toast";
import { send } from "./send";

const FOLDERS: [Folder, string, empty: string][] = [
  ["new", "New", "No new messages."],
  ["answered", "Answered", "Nothing answered yet."],
  ["held", "Held back", "Nothing held back."],
  ["hidden", "Hidden", "Nothing hidden."],
];

const HELD = {
  link: "It has a link in it",
  word: "It has a word from your list",
} as const;

// The Messages screen (design.md §14.34): four folders, and what can be done with each
// message. Deleting and blocking ask first.
export function MessageList({
  initial,
  blockable,
  open: initiallyOpen,
}: {
  initial: AdminMessage[];
  /** The messages whose sender is still remembered (lib/darkroom/senders.ts). */
  blockable: number[];
  open: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState(initial);
  const [folder, setFolder] = useState<Folder>("new");
  const [open, setOpen] = useState(initiallyOpen);
  const [forgotten, setForgotten] = useState<number[]>([]);
  const shown = items.filter(({ status }) => status === folder);

  const toggleOpen = async (next: boolean) => {
    setOpen(next);
    const result = await send("settings", "PATCH", { isOpen: next });
    if (result?.status !== 200) {
      setOpen(!next);
      return toast.error("Couldn't change that. Try again.");
    }
    toast.success(
      next
        ? "Your page takes messages."
        : "Your page says you're not taking messages.",
    );
  };

  const change = async (id: number, body: Change, said: string) => {
    const result = await send<AdminMessage>(`messages/${id}`, "PATCH", body);
    const { item } = result ?? {};
    if (!item) return toast.error("Couldn't change that. Try again.");
    setItems((all) => all.map((one) => (one.id === id ? item : one)));
    toast.success(said);
  };

  const remove = async (message: AdminMessage) => {
    if (
      !(await confirm({
        title: "Delete this message?",
        text: message.answer
          ? "The message and your answer are removed for good. You can't undo this."
          : "It is removed for good. You can't undo this.",
        confirmLabel: "Delete",
      }))
    )
      return;
    const result = await send(`messages/${message.id}`, "DELETE");
    if (result?.status !== 200)
      return toast.error("Couldn't delete that. Try again.");
    setItems((all) => all.filter(({ id }) => id !== message.id));
    toast.success("Message deleted.");
  };

  const block = async (message: AdminMessage) => {
    if (
      !(await confirm({
        title: "Block this sender?",
        text: "Their connection can't send you anything for a day from when they wrote this. On mobile data many people share one connection, so this can stop someone else too.",
        confirmLabel: "Block",
      }))
    )
      return;
    const result = await send(`messages/${message.id}/block`, "POST");
    if (result?.status === 409) {
      setForgotten((all) => [...all, message.id]);
      return toast.error(
        "This sender is already forgotten, so they can't be blocked.",
      );
    }
    if (result?.status !== 200)
      return toast.error("Couldn't block them. Try again.");
    toast.success("Blocked for a day at most.");
  };

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-6 rounded-lg bg-surface p-4">
        <div>
          <p className="font-medium text-foreground">Take messages</p>
          <p className="mt-0.5 text-sm text-muted">
            {open
              ? "Anyone with your link can write to you."
              : "Your page says to come back later."}
          </p>
        </div>
        <Switch checked={open} onChange={toggleOpen} label="Take messages" />
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="-mx-1 max-w-full overflow-x-auto px-1 [scrollbar-width:none]">
          <div
            role="group"
            aria-label="Folder"
            className="inline-flex rounded-full bg-surface p-1"
          >
            {FOLDERS.map(([value, name]) => (
              <button
                key={value}
                type="button"
                aria-pressed={folder === value}
                onClick={() => setFolder(value)}
                className={cn(
                  "h-11 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150 sm:px-4",
                  folder === value
                    ? "bg-surface-raised text-foreground shadow-sm"
                    : "text-muted [@media(hover:hover)]:hover:text-foreground",
                )}
              >
                {name}{" "}
                <span className="tabular-nums">
                  {items.filter(({ status }) => status === value).length}
                </span>
              </button>
            ))}
          </div>
        </div>
        <Button variant="secondary" size="sm" href="/darkroom/share">
          Share your link
        </Button>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-lg bg-surface px-6 py-16 text-center">
          <p className="text-h3">
            {FOLDERS.find(([value]) => value === folder)?.[2]}
          </p>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-lg bg-surface">
          {shown.map((message) => (
            <li
              key={message.id}
              className="border-b border-border p-4 last:border-b-0"
            >
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                <time
                  dateTime={message.createdAt}
                  title={fullDate(message.createdAt)}
                  suppressHydrationWarning
                >
                  {relativeTime(message.createdAt)}
                </time>
                {message.isPublic && <Tag>On your page</Tag>}
                {message.heldReason && <span>{HELD[message.heldReason]}</span>}
              </p>
              <p className="mt-1 text-body wrap-anywhere whitespace-pre-wrap text-foreground">
                {message.text}
              </p>
              {message.answer && (
                <p className="mt-3 border-l-2 border-primary pl-3 text-body wrap-anywhere whitespace-pre-wrap text-foreground">
                  <span className="sr-only">Your answer: </span>
                  {message.answer}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {message.status === "new" && (
                  <Button
                    size="sm"
                    magnetic={false}
                    onClick={() =>
                      router.push(`/darkroom/messages/${message.id}`)
                    }
                  >
                    Answer
                  </Button>
                )}
                {message.status === "answered" && (
                  <>
                    <Button
                      size="sm"
                      magnetic={false}
                      onClick={() =>
                        router.push(`/darkroom/share?message=${message.id}`)
                      }
                    >
                      Share
                    </Button>
                    <Action
                      onClick={() =>
                        router.push(`/darkroom/messages/${message.id}`)
                      }
                    >
                      Edit
                    </Action>
                    <Action
                      onClick={() =>
                        change(
                          message.id,
                          { do: "public", isPublic: !message.isPublic },
                          message.isPublic
                            ? "Taken off your page."
                            : "It's on your page.",
                        )
                      }
                    >
                      {message.isPublic ? "Take off page" : "Put on page"}
                    </Action>
                  </>
                )}
                {message.status === "held" || message.status === "hidden" ? (
                  <Action
                    onClick={() =>
                      change(
                        message.id,
                        { do: "restore" },
                        message.answer ? "Back in Answered." : "Moved to New.",
                      )
                    }
                  >
                    {message.answer ? "Move to Answered" : "Move to New"}
                  </Action>
                ) : (
                  <Action
                    onClick={() =>
                      change(message.id, { do: "hide" }, "Hidden.")
                    }
                  >
                    Hide
                  </Action>
                )}
                <Action onClick={() => remove(message)}>Delete</Action>
                {blockable.includes(message.id) &&
                  !forgotten.includes(message.id) && (
                    <Action onClick={() => block(message)}>
                      Block sender today
                    </Action>
                  )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const Action = ({
  onClick,
  children,
}: {
  onClick: () => void;
  children: string;
}) => (
  <Button variant="secondary" size="sm" magnetic={false} onClick={onClick}>
    {children}
  </Button>
);
