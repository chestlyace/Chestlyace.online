"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Messages } from "@/content/messages/en";
import { MIN_FORM_SECONDS } from "@/lib/contact";
import { DARKROOM_LIMITS } from "@/lib/darkroom/limits";
import { format } from "@/lib/i18n/format";

const SINK_MS = 900;

// The tray (design.md §13.91): the sheet is the message field, and sending sinks it. The
// words stay in the field until the server has them.
export function Tray({ words }: { words: Messages["darkroom"] }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"write" | "sending" | "sent">("write");
  const [problem, setProblem] = useState<string | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const done = useRef<HTMLParagraphElement>(null);
  const shownAt = useRef(0);
  const again = useRef(false);

  useEffect(() => {
    if (state === "sent") done.current?.focus({ preventScroll: true });
    if (state !== "write") return;
    shownAt.current = Date.now();
    if (again.current) field.current?.focus();
    again.current = false;
  }, [state]);

  const stay = (message: string) => {
    setProblem(message);
    setState("write");
    again.current = true;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (state !== "write") return;
    if (!text.trim()) {
      setProblem(words.empty);
      field.current?.focus();
      return;
    }
    setProblem(null);
    setState("sending");
    // A quick writer waits out the shortest time a person takes (lib/contact.ts).
    const started = shownAt.current;
    const left = MIN_FORM_SECONDS * 1000 - (Date.now() - started);
    await new Promise((resolve) =>
      setTimeout(resolve, Math.max(left, SINK_MS)),
    );
    try {
      const response = await fetch("/api/darkroom/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          website: honeypot.current?.value ?? "",
          elapsedMs: Date.now() - started,
        }),
      });
      if (response.ok) {
        setText("");
        setState("sent");
      } else if (response.status === 429) stay(words.tooMany);
      else if (response.status === 403) {
        const { error } = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        stay(error === "closed" ? words.closed : words.failed);
      } else stay(words.failed);
    } catch {
      stay(words.failed);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="dr-tray" data-sinking={state === "sending" || undefined}>
        <div className="dr-bath">
          <div className="dr-sheet">
            {state === "sent" ? (
              <p ref={done} tabIndex={-1} className="dr-done">
                {words.sent}
              </p>
            ) : (
              <>
                <label className="sr-only" htmlFor="message">
                  {words.field}
                </label>
                <textarea
                  ref={field}
                  id="message"
                  value={text}
                  maxLength={DARKROOM_LIMITS.message}
                  placeholder={words.placeholder}
                  readOnly={state === "sending"}
                  aria-invalid={problem ? true : undefined}
                  aria-describedby={
                    problem ? "message-problem message-count" : "message-count"
                  }
                  onChange={(event) => {
                    setText(event.target.value);
                    setProblem(null);
                  }}
                />
                <p id="message-count" className="dr-count">
                  <span aria-hidden="true">
                    {text.length} / {DARKROOM_LIMITS.message}
                  </span>
                  <span className="sr-only">
                    {format(words.count, {
                      count: text.length,
                      limit: DARKROOM_LIMITS.message,
                    })}
                  </span>
                </p>
              </>
            )}
          </div>
          <div className="dr-wave" aria-hidden="true" />
        </div>
      </div>

      {/* A trap for bots: people never see or reach this field. */}
      <div
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
      >
        <label>
          {words.website}
          <input
            ref={honeypot}
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </label>
      </div>

      <p id="message-problem" role="alert" className="dr-problem">
        {problem}
      </p>
      {state === "sent" ? (
        <button
          type="button"
          className="dr-ghost"
          onClick={() => {
            again.current = true;
            setState("write");
          }}
        >
          {words.again}
        </button>
      ) : (
        <button type="submit" className="dr-go" aria-busy={state === "sending"}>
          {state === "sending" ? words.sending : words.send}
        </button>
      )}
    </form>
  );
}
