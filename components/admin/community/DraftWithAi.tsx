"use client";

import { Check as Tick, ChevronDown, Plus, Sparkles } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/shared/Button";
import { FormField, fieldControl } from "@/components/shared/FormField";
import {
  type CommunityForm,
  type CreativesEvent,
  type ScreenForm,
  type Size,
} from "@/lib/admin/communityForm";
import { COMMUNITY_LIMITS } from "@/lib/admin/schemas";
import { cn } from "@/lib/cn";
import { thumbnailUrl } from "@/lib/cloudinary";
import {
  DRAFT_TEXT,
  askAccess,
  askDraft,
  blockedBy,
  checkText,
  draftProblem,
  landedText,
  type DraftAccess,
  type DraftProblem,
} from "@/lib/draft/ask";
import { askFocus, atCentre } from "@/lib/draft/client";
import {
  againBody,
  againOf,
  canFill,
  choicesOf,
  chosen,
  draftBody,
  eventInWords,
  landingOf,
  markOf,
  placeMark,
  roomIn,
  withLanding,
  withScreen,
  withWords,
  withoutLanding,
  type Check,
  type Choice,
  type Landing,
} from "@/lib/draft/event";
import type { FocusOf } from "@/lib/draft/faces";
import { MAX_WORDS } from "@/lib/draft/limits";
import { Dropzone } from "../BulkUpload";
import { AiDraftMark } from "../TranslateButton";
import type { FieldDraft } from "../useFrenchDraft";
import { Section } from "./editorParts";
import { useCommunityUploads } from "./uploads";

// "Draft with AI" (design.md §13.89, D101): the panel, and what each picture shows of a
// draft. The editor owns its form: an answer goes in it unsaved, into empty fields only,
// and Undo takes it out again.

type Again = {
  /** What the last press on this picture replaced. */
  before?: Partial<ScreenForm>;
  check?: Check[];
  text?: string;
  problem?: string;
};

type Run =
  | { state: "idle" }
  /** `key` is the picture whose "Draft again" was pressed. */
  | { state: "working"; step: string; key: string | null }
  | { state: "done"; text: string }
  | { state: "error"; problem: DraftProblem; limit?: number };

/** What the last draft left to look at. It outlives a save, not the page. */
type Review = {
  found: FocusOf[];
  /** The pictures it could choose from and that were not in the event. */
  offered: Choice[];
  check: Check[];
  wall: ReadonlySet<string>;
};

type Press = {
  ticked: Choice[];
  words: string;
  asStory: boolean;
  keep: number;
};

export function useEventDraft({
  form,
  onForm,
  eventId,
  album,
  access: start,
}: {
  form: CommunityForm;
  onForm: (change: (form: CommunityForm) => CommunityForm) => void;
  eventId?: number;
  /** The Creatives event it was started from. */
  album?: CreativesEvent;
  access: DraftAccess;
}) {
  const [access, setAccess] = useState(start);
  const [run, setRun] = useState<Run>({ state: "idle" });
  const [said, setSaid] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [undo, setUndo] = useState<{
    landing: Landing;
    more: ReadonlySet<string>;
  } | null>(null);
  const [again, setAgain] = useState<Readonly<Record<string, Again>>>({});
  // What the AI wrote and nobody has saved, as `markOf` names it.
  const [marks, setMarks] = useState<ReadonlySet<string>>(new Set());
  const working = useRef<AbortController | null>(null);
  // The form as it is now, for an answer that arrives after other edits.
  const latest = useRef(form);
  useEffect(() => {
    latest.current = form;
  });

  const refresh = useCallback(() => {
    void askAccess().then((now) => {
      if (now) setAccess(now);
    });
  }, []);
  useEffect(() => {
    if (start.drafting) refresh();
    // Leaving the editor stops a draft that is still being written.
    return () => working.current?.abort();
  }, [start.drafting, refresh]);

  const mark = (more: string[]) =>
    setMarks((now) => new Set([...now, ...more]));

  /** Runs one press at a time; false when another one is under way. */
  const only = async (work: (signal: AbortSignal) => Promise<void>) => {
    if (working.current) return;
    const controller = new AbortController();
    working.current = controller;
    await work(controller.signal);
    working.current = null;
  };
  const step = (text: string, key: string | null) => {
    setRun({ state: "working", step: text, key });
    setSaid(text);
  };
  const failed = (problem: DraftProblem, limit?: number) => {
    if (problem === "not-configured")
      setAccess((now) => ({ ...now, drafting: false }));
    setSaid(draftProblem(problem, limit));
  };

  const press = ({ ticked, words, asStory, keep }: Press) =>
    only(async (signal) => {
      const checks: Check[] = [];
      let found: FocusOf[] = [];
      // Cancelled, the last draft is still in the form, and so is its Undo.
      const last: Run = run.state === "done" ? run : { state: "idle" };
      const stopped = () => {
        setRun(last);
        setSaid("");
      };

      step(DRAFT_TEXT.faces(ticked.length), null);
      const faces = await askFocus(
        ticked.map(({ id, url, width, height }) => ({
          id,
          url,
          width,
          height,
        })),
        signal,
      );
      if (signal.aborted) return stopped();
      if (faces.ok) found = faces.answer;
      // Refused by AWS: the draft goes on without them.
      else
        checks.push({
          why: faces.problem === "not-configured" ? "faces-off" : "no-faces",
        });

      step(DRAFT_TEXT.writing, null);
      const outcome = await askDraft(
        draftBody(latest.current, {
          eventId,
          album,
          ticked,
          found,
          words,
          asStory,
          keep,
        }),
        signal,
      );
      if (signal.aborted) return stopped();
      // Every press that reached the model counts, failed or not.
      refresh();
      if (!outcome.ok) {
        const problem = outcome.problem as DraftProblem;
        setRun({ state: "error", problem, limit: outcome.limit });
        return failed(problem, outcome.limit);
      }
      const landing = landingOf(latest.current, ticked, found, outcome.draft);
      onForm((now) => withLanding(now, landing));
      mark(landing.marks);
      setUndo({ landing, more: new Set() });
      setReview({
        found,
        offered: ticked.filter(({ key }) => !key),
        check: [...landing.check, ...checks],
        wall: new Set(landing.wall),
      });
      const text = landedText(landing);
      setRun({ state: "done", text });
      setSaid(text);
    });

  const undoLast = () => {
    if (!undo) return;
    const { landing, more } = undo;
    onForm((now) => withoutLanding(now, landing, more));
    // What was written again on those pictures went with it.
    setAgain((now) =>
      Object.fromEntries(
        Object.entries(now).filter(([key]) => !landing.before.has(key)),
      ),
    );
    setUndo(null);
    setReview(null);
    setRun({ state: "idle" });
    setSaid("The draft is undone.");
  };

  const pressAgain = (screen: ScreenForm) =>
    only(async (signal) => {
      const { key } = screen;
      const say = (change: Again) =>
        setAgain((now) => ({ ...now, [key]: change }));
      const last = run.state === "working" ? { state: "idle" as const } : run;
      say({});
      step(DRAFT_TEXT.busy, key);
      const outcome = await askDraft(
        againBody(latest.current, screen, album, eventId),
        signal,
      );
      // The line of the last draft comes back under its own button.
      setRun(last);
      if (signal.aborted) return setSaid("");
      refresh();
      if (!outcome.ok) {
        const problem = outcome.problem as DraftProblem;
        say({ problem: draftProblem(problem, outcome.limit) });
        return failed(problem, outcome.limit);
      }
      const now = latest.current.screens.find((one) => one.key === key);
      if (!now) return setSaid("");
      const { fill, before, marks, check } = againOf(
        screen,
        now,
        outcome.draft,
      );
      onForm((current) => withWords(current, key, fill));
      mark(marks);
      const wrote = Object.keys(fill).length > 0;
      const text = wrote ? DRAFT_TEXT.againDone : DRAFT_TEXT.noAgain;
      say({ text, check, ...(wrote ? { before } : {}) });
      setSaid(text);
    });

  const busy = run.state === "working";
  const has = (at: string, value: string) =>
    value !== "" && marks.has(markOf(at, value));

  return {
    access,
    run,
    said,
    busy,
    press,
    cancel: () => working.current?.abort(),
    undo: undo ? undoLast : undefined,
    review,
    /** Puts one of "Not picked" in the event, last. */
    add: (choice: Choice) => {
      if (!review || roomIn(latest.current) === 0) return;
      const screen = chosen(choice, review.found);
      onForm((now) => withScreen(now, screen));
      if (!atCentre(screen)) mark([placeMark(screen.key, screen)]);
      setUndo(
        (now) => now && { ...now, more: new Set([...now.more, screen.key]) },
      );
      setSaid("Picture added.");
    },
    /** The mark of a field the AI wrote, until it is edited or saved. */
    field: (at: string, value: string): FieldDraft | undefined =>
      has(at, value)
        ? { mark: <AiDraftMark />, action: null, filling: false, fresh: true }
        : undefined,
    placed: (at: string, place: Parameters<typeof placeMark>[1]) =>
      marks.has(placeMark(at, place)),
    goodForWall: (key: string) => review?.wall.has(key) ?? false,
    /** "Draft again" and what came of it, for one picture; none when it isn't set up. */
    again: (screen: ScreenForm, name: string): ReactNode => {
      if (!access.drafting) return null;
      const { before, check = [], text, problem } = again[screen.key] ?? {};
      const mine = run.state === "working" && run.key === screen.key;
      return (
        <DraftAgain
          name={name}
          busy={mine}
          blocked={busy && !mine}
          text={text}
          problem={problem}
          check={check}
          onPress={() => void pressAgain(screen)}
          onCancel={() => working.current?.abort()}
          onUndo={
            before &&
            (() => {
              onForm((now) => withWords(now, screen.key, before));
              setAgain((now) => ({ ...now, [screen.key]: {} }));
              setSaid("Undone.");
            })
          }
        />
      );
    },
    /**
     * Call when a save starts, and what it returns once it is saved: what was saved is no
     * draft any more. A draft that came while it was on its way still is one.
     */
    saving: () => {
      const saved = { marks, undo };
      return () => {
        setMarks((now) => new Set([...now].filter((m) => !saved.marks.has(m))));
        setAgain({});
        setUndo((now) => (now === saved.undo ? null : now));
        setRun((now) =>
          now.state === "done" && run === now ? { state: "idle" } : now,
        );
      };
    },
  };
}

type EventDraft = ReturnType<typeof useEventDraft>;

const textButton = "link-inline rounded-sm font-medium";
// 44px to tap; the line stays under the words.
const TALL = "relative before:absolute before:-inset-x-2 before:-inset-y-3";
const small = "text-sm text-muted";
const FADE = "motion-safe:animate-[hero-fade-in_200ms_ease-out]";

function DraftAgain({
  name,
  busy,
  blocked,
  text,
  problem,
  check,
  onPress,
  onCancel,
  onUndo,
}: {
  name: string;
  busy: boolean;
  blocked: boolean;
  text?: string;
  problem?: string;
  check: Check[];
  onPress: () => void;
  onCancel: () => void;
  onUndo?: () => void;
}) {
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center gap-x-4">
        <button
          type="button"
          aria-label={`${DRAFT_TEXT.again}: the words of ${name}`}
          aria-busy={busy || undefined}
          aria-disabled={busy || blocked || undefined}
          onClick={busy || blocked ? undefined : onPress}
          className={cn(
            textButton,
            TALL,
            "inline-flex items-center gap-1.5 text-sm aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
          )}
        >
          <Sparkles aria-hidden="true" className="size-4" />
          {busy ? DRAFT_TEXT.busy : DRAFT_TEXT.again}
        </button>
        {busy && (
          <button
            type="button"
            onClick={onCancel}
            className={cn(textButton, TALL, "text-sm")}
          >
            Cancel
          </button>
        )}
      </div>
      {problem && <p className="text-sm text-danger">{problem}</p>}
      {text && (
        <p className={cn(small, FADE)}>
          {text}{" "}
          {onUndo && (
            <button type="button" onClick={onUndo} className={textButton}>
              {DRAFT_TEXT.undo}
            </button>
          )}
        </p>
      )}
      {check.length > 0 && (
        <ul className={cn("grid gap-1", small)}>
          {check.map((one, index) => (
            <li key={index}>{sentence(checkText(one, true))}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The number typed, within what the event can take. */
const keepOf = (typed: string, room: number) => {
  const least = Math.min(3, room);
  const number = Math.round(Number(typed)) || least;
  return Math.min(Math.max(number, least), room);
};

export function DraftPanel({
  draft,
  form,
  album,
  onPicture,
}: {
  draft: EventDraft;
  form: CommunityForm;
  album?: CreativesEvent;
  /** Goes to a picture of the event. */
  onPicture: (key: string) => void;
}) {
  const id = useId();
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [uploaded, setUploaded] = useState<Size[]>([]);
  const [words, setWords] = useState("");
  const [asStory, setAsStory] = useState(true);
  const [typed, setTyped] = useState("15");
  const uploads = useCommunityUploads((size) =>
    setUploaded((all) => [...all, size]),
  );

  const { access, run, said } = draft;
  const choices = choicesOf(form, album, uploaded);
  const ticked = choices.filter(({ url }) => !unticked.has(url));
  const room = roomIn(form);
  const hasStory = form.story.trim() !== "";
  const story = asStory && !hasStory;
  const blocked = blockedBy({
    access,
    ticked: ticked.length,
    uploading: uploads.jobs.some((job) => !job.error),
    words: words.trim().length,
    canFill: canFill(form, ticked, story && words.trim() !== ""),
  });
  const busy = run.state === "working" && run.key === null;
  const waiting = draft.busy && !busy;
  const press = () =>
    void draft.press({
      ticked,
      words,
      asStory: story,
      keep: keepOf(typed, room),
    });

  return (
    <Section title={DRAFT_TEXT.title} helper={DRAFT_TEXT.helper}>
      <fieldset className="min-w-0">
        <legend className="text-sm font-medium text-foreground">
          Pictures to choose from
        </legend>
        {choices.length > 0 && (
          <>
            <div className="mb-1 flex min-h-11 flex-wrap items-center justify-between gap-x-3">
              <p className={small}>
                {DRAFT_TEXT.ticked(ticked.length, choices.length)}
              </p>
              <button
                type="button"
                onClick={() =>
                  setUnticked(
                    ticked.length > 0
                      ? new Set(choices.map(({ url }) => url))
                      : new Set(),
                  )
                }
                className={cn(textButton, TALL, "text-sm")}
              >
                {ticked.length > 0 ? "Untick all" : "Tick all"}
              </button>
            </div>
            <ul className="mb-4 grid max-h-[26rem] grid-cols-[repeat(auto-fill,6rem)] gap-2.5 overflow-y-auto p-1">
              {choices.map((choice, index) => (
                <li key={choice.url}>
                  <Tile
                    choice={choice}
                    label={`Picture ${index + 1}, ${choice.alt || fileName(choice.url)}`}
                    ticked={!unticked.has(choice.url)}
                    onTick={(on) =>
                      setUnticked((now) => {
                        const next = new Set(now);
                        if (on) next.delete(choice.url);
                        else next.add(choice.url);
                        return next;
                      })
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        )}
        <div className={choices.length > 0 ? undefined : "mt-3"}>
          <Dropzone
            use="community"
            multiple
            label="Upload pictures to choose from"
            onFiles={uploads.add}
            jobs={uploads.jobs}
            onDismiss={uploads.dismiss}
          />
        </div>
      </fieldset>

      <FormField id={`${id}-words`} label="Tell me about the day" optional>
        <p id={`${id}-given`} className="-mt-1 mb-2 text-sm text-muted">
          {DRAFT_TEXT.given(eventInWords(form))}
        </p>
        <textarea
          id={`${id}-words`}
          value={words}
          rows={5}
          aria-describedby={`${id}-given ${id}-count`}
          aria-invalid={words.trim().length > MAX_WORDS || undefined}
          onChange={(event) => setWords(event.target.value)}
          className={cn(
            fieldControl,
            "max-h-[30rem] min-h-40 resize-y px-4 py-3",
          )}
        />
        <p
          id={`${id}-count`}
          className={cn(
            "mt-1.5 text-right text-sm",
            words.trim().length > MAX_WORDS ? "text-danger" : "text-muted",
          )}
        >
          {words.trim().length} / {MAX_WORDS}
        </p>
      </FormField>

      <div>
        <label
          className={cn(
            "flex min-h-12 items-center gap-3 text-body text-foreground",
            hasStory ? "opacity-50" : "cursor-pointer",
          )}
        >
          <input
            type="checkbox"
            checked={story}
            disabled={hasStory}
            aria-describedby={`${id}-story`}
            onChange={(event) => setAsStory(event.target.checked)}
            className="size-5 shrink-0 accent-primary"
          />
          {DRAFT_TEXT.asStory}
        </label>
        <p id={`${id}-story`} className={small}>
          {hasStory ? DRAFT_TEXT.hasStory : DRAFT_TEXT.asStoryHelper}
        </p>
      </div>

      {room === 0 ? (
        <p className={small}>{DRAFT_TEXT.full}</p>
      ) : (
        <FormField
          id={`${id}-keep`}
          label="How many pictures to keep"
          helper={
            room < COMMUNITY_LIMITS.screens ? DRAFT_TEXT.room(room) : undefined
          }
        >
          <input
            id={`${id}-keep`}
            type="number"
            inputMode="numeric"
            min={Math.min(3, room)}
            max={room}
            value={Number(typed) > room ? room : typed}
            aria-describedby={
              room < COMMUNITY_LIMITS.screens ? `${id}-keep-help` : undefined
            }
            onChange={(event) => setTyped(event.target.value)}
            onBlur={() => setTyped(String(keepOf(typed, room)))}
            // A number to draft with, not a field to save.
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
            className={cn(fieldControl, "h-12 px-4 sm:w-40")}
          />
        </FormField>
      )}

      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            magnetic={false}
            loading={busy}
            // Not the `disabled` attribute: the button keeps the focus it had.
            aria-disabled={Boolean(blocked) || waiting || undefined}
            onClick={blocked || waiting ? undefined : press}
            className="max-md:h-12 max-md:w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:bg-primary!"
          >
            {!busy && <Sparkles aria-hidden="true" />}
            {busy ? DRAFT_TEXT.busy : DRAFT_TEXT.button}
          </Button>
          {busy ? (
            <button
              type="button"
              onClick={draft.cancel}
              className={cn(textButton, TALL, "text-sm")}
            >
              Cancel
            </button>
          ) : (
            access.drafting &&
            access.left !== undefined &&
            access.left > 0 && (
              <p className={small}>{DRAFT_TEXT.left(access.left)}</p>
            )
          )}
        </div>
        {run.state === "working" && run.key === null ? (
          <p className={small}>
            {run.step}… {DRAFT_TEXT.slow}
          </p>
        ) : run.state === "error" && run.problem !== "not-configured" ? (
          <p className="text-sm text-danger">
            {draftProblem(run.problem, run.limit)}{" "}
            {run.problem === "failed" && (
              <button
                type="button"
                disabled={Boolean(blocked) || waiting}
                onClick={press}
                className={cn(textButton, "disabled:opacity-50")}
              >
                Try again
              </button>
            )}
            {draft.undo && (
              <button
                type="button"
                onClick={draft.undo}
                className={cn(textButton, "ml-3")}
              >
                Undo the last draft
              </button>
            )}
          </p>
        ) : run.state === "done" ? (
          <p className={cn("text-sm text-foreground", FADE)}>
            {run.text}{" "}
            {draft.undo && (
              <button type="button" onClick={draft.undo} className={textButton}>
                {DRAFT_TEXT.undo}
              </button>
            )}
          </p>
        ) : (
          blocked && <p className={small}>{blocked}</p>
        )}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {said}
      </p>

      {draft.review && (
        <ReviewLists
          // Another draft opens and closes its lists afresh.
          key={listsOf(draft.review)}
          review={draft.review}
          form={form}
          onPicture={onPicture}
          onAdd={draft.add}
        />
      )}
    </Section>
  );
}

const listsOf = ({ check, offered }: Review) =>
  JSON.stringify([check, offered.map(({ url }) => url)]);

const fileName = (url: string) =>
  url
    .split("/")
    .at(-1)!
    .replace(/\.\w+$/, "");

function Thumb({ url, className }: { url: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail
    <img
      src={thumbnailUrl(url, 192)}
      alt=""
      loading="lazy"
      className={cn("object-cover", className)}
    />
  );
}

function Tile({
  choice,
  label,
  ticked,
  onTick,
}: {
  choice: Choice;
  label: string;
  ticked: boolean;
  onTick: (on: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "relative block size-24 cursor-pointer overflow-hidden rounded-sm bg-surface-raised has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
        ticked && "ring-3 ring-primary",
      )}
    >
      <input
        type="checkbox"
        className="absolute inset-0 opacity-0"
        checked={ticked}
        onChange={(event) => onTick(event.target.checked)}
        aria-label={`${label}${choice.key ? ", in this event" : ""}`}
      />
      <Thumb
        url={choice.url}
        className={cn("size-full", !ticked && "opacity-45")}
      />
      {ticked && (
        <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
          <Tick className="size-4" aria-hidden="true" />
        </span>
      )}
      {choice.key && (
        <span className="absolute inset-x-0 bottom-0 bg-background/90 py-0.5 text-center text-xs text-foreground">
          In this event
        </span>
      )}
    </label>
  );
}

function List({
  title,
  open,
  onOpen,
  children,
}: {
  title: string;
  open: boolean;
  onOpen: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <details
      open={open}
      onToggle={(event) => onOpen(event.currentTarget.open)}
      className={cn("group rounded-lg bg-surface", FADE)}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-lg px-4 text-body font-medium text-foreground [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          className="size-5 text-muted transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="p-4 pt-1">{children}</div>
    </details>
  );
}

function ReviewLists({
  review: { check, offered },
  form,
  onPicture,
  onAdd,
}: {
  review: Review;
  form: CommunityForm;
  onPicture: (key: string) => void;
  onAdd: (choice: Choice) => void;
}) {
  const [checkOpen, setCheckOpen] = useState(true);
  const [leftOpen, setLeftOpen] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const here = new Set(form.screens.map(({ url }) => url));
  const left = offered.filter(({ url }) => !here.has(url));
  const full = roomIn(form) === 0;
  // By their place in the event, then those that are not in it.
  const inOrder = check
    .map((one) => ({
      one,
      at: form.screens.findIndex(({ url }) => url === one.url),
    }))
    .sort((a, b) => (a.at < 0 ? 99 : a.at) - (b.at < 0 ? 99 : b.at));

  const toLeft = (url: string) => {
    setLeftOpen(true);
    // Once it is open.
    window.setTimeout(() => {
      const tile = [...(list.current?.children ?? [])].find(
        (item) => (item as HTMLElement).dataset.url === url,
      );
      tile?.scrollIntoView({ block: "center" });
      tile?.querySelector("button")?.focus({ preventScroll: true });
    }, 0);
  };

  return (
    <div className="grid gap-3">
      {check.length > 0 && (
        <List
          title={`Please check (${check.length})`}
          open={checkOpen}
          onOpen={setCheckOpen}
        >
          <ul className="grid gap-3">
            {inOrder.map(({ one, at }, index) => {
              const out = left.some(({ url }) => url === one.url);
              const text = checkText(one);
              if (!one.url)
                return (
                  <li key={index} className="text-sm text-foreground">
                    {sentence(text)}
                  </li>
                );
              const name =
                at >= 0 ? `Picture ${at + 1}` : "A picture I didn't use";
              return (
                <li
                  key={index}
                  className="flex items-start gap-3 text-sm text-foreground"
                >
                  <Thumb
                    url={one.url}
                    className="size-11 shrink-0 rounded-xs"
                  />
                  <p className="min-w-0 pt-0.5 wrap-anywhere">
                    {at >= 0 || out ? (
                      <button
                        type="button"
                        onClick={() =>
                          at >= 0
                            ? onPicture(form.screens[at].key)
                            : toLeft(one.url!)
                        }
                        className={cn(
                          textButton,
                          "relative before:absolute before:-inset-3",
                        )}
                      >
                        {name}
                      </button>
                    ) : (
                      name
                    )}
                    : {text}
                  </p>
                </li>
              );
            })}
          </ul>
        </List>
      )}
      {left.length > 0 && (
        <List
          title={`Not picked (${left.length})`}
          open={leftOpen}
          onOpen={setLeftOpen}
        >
          {full && (
            <p className={cn(small, "mb-3")}>
              The event has all the pictures it can hold.
            </p>
          )}
          <ul
            ref={list}
            className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-[repeat(auto-fill,6rem)]"
          >
            {left.map((choice) => (
              <li key={choice.url} data-url={choice.url}>
                <Thumb
                  url={choice.url}
                  className="aspect-square w-full rounded-sm"
                />
                <button
                  type="button"
                  disabled={full}
                  aria-label={`Add ${choice.alt || fileName(choice.url)}`}
                  onClick={() => onAdd(choice)}
                  className={cn(
                    textButton,
                    TALL,
                    "mt-2 mb-2 inline-flex items-center gap-1 text-sm disabled:opacity-50",
                  )}
                >
                  <Plus aria-hidden="true" className="size-4" />
                  Add
                </button>
              </li>
            ))}
          </ul>
        </List>
      )}
    </div>
  );
}
