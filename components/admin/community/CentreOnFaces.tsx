"use client";

import { ScanFace } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/shared/Button";
import type { ScreenForm } from "@/lib/admin/communityForm";
import type { Point } from "@/lib/community/focus";
import {
  FACES_TEXT,
  askFocus,
  askPoints,
  centredText,
  placesFrom,
  placesNow,
  toCentre,
  withPlaces,
  type FacesOutcome,
} from "@/lib/draft/client";
import type { Size } from "@/lib/admin/communityForm";
import { AiDraftMark } from "../TranslateButton";
import { useConfirm } from "../ConfirmDialog";

// "Centre on faces" (design.md §13.89, D101): asks the server where the faces are and puts
// the camera on them, unsaved, with Undo. The editors own their forms.

type Run =
  | { state: "idle" }
  | { state: "working"; pictures: number }
  | { state: "done"; text: string }
  | { state: "error" };

/** One press at a time, and what the line under the button says. */
function useRun() {
  const [run, setRun] = useState<Run>({ state: "idle" });
  const [off, setOff] = useState(false);
  const [said, setSaid] = useState("");
  const working = useRef<AbortController | null>(null);
  useEffect(() => () => working.current?.abort(), []);

  const say = useCallback((text: string) => {
    setRun({ state: "done", text });
    setSaid(text);
  }, []);
  /** The answer; null when there is nothing to fill. */
  const start = async <T,>(
    pictures: number,
    call: (signal: AbortSignal) => Promise<FacesOutcome<T>>,
  ): Promise<T | null> => {
    if (working.current) return null;
    const controller = new AbortController();
    working.current = controller;
    setRun({ state: "working", pictures });
    setSaid(FACES_TEXT.working(pictures));
    const outcome = await call(controller.signal);
    working.current = null;
    // Cancelled, or the editor was left, as the answer arrived.
    if (controller.signal.aborted) {
      setRun({ state: "idle" });
      setSaid("");
      return null;
    }
    if (outcome.ok) return outcome.answer;
    if (outcome.problem === "not-configured") setOff(true);
    setRun({ state: "error" });
    setSaid(
      outcome.problem === "not-configured"
        ? FACES_TEXT.off
        : `${FACES_TEXT.failed} Try again.`,
    );
    return null;
  };
  const cancel = useCallback(() => working.current?.abort(), []);
  const reset = useCallback(
    () => setRun((now) => (now.state === "working" ? now : { state: "idle" })),
    [],
  );
  return { run, off, said, say, start, cancel, reset };
}

const textButton = "link-inline rounded-sm font-medium";

function FacesButton({
  runner: { run, off, said, cancel },
  label,
  helper,
  nothing,
  onPress,
  onUndo,
}: {
  runner: ReturnType<typeof useRun>;
  label: string;
  helper: string;
  /** Why there is nothing to do, if there is nothing. */
  nothing?: string | null;
  onPress: () => void;
  onUndo?: () => void;
}) {
  const busy = run.state === "working";
  const blocked = off || Boolean(nothing);
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          magnetic={false}
          loading={busy}
          // Not the `disabled` attribute: the button keeps the focus it had.
          aria-disabled={blocked || undefined}
          onClick={blocked ? undefined : onPress}
          className="max-md:min-h-12 max-md:flex-1 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:border-border! aria-disabled:hover:bg-tile!"
        >
          {!busy && <ScanFace aria-hidden="true" />}
          {busy ? FACES_TEXT.busy : label}
        </Button>
        {busy && (
          <button
            type="button"
            onClick={cancel}
            className={`${textButton} relative text-sm before:absolute before:-inset-x-2 before:-inset-y-3`}
          >
            Cancel
          </button>
        )}
      </div>
      {off ? (
        <p className="text-sm text-muted">{FACES_TEXT.off}</p>
      ) : run.state === "error" ? (
        <p className="text-sm text-danger">
          {FACES_TEXT.failed}{" "}
          <button
            type="button"
            disabled={blocked}
            onClick={onPress}
            className={textButton}
          >
            Try again
          </button>
        </p>
      ) : (
        <p className="text-sm text-muted">
          {run.state === "working"
            ? `${FACES_TEXT.working(run.pictures)}…`
            : run.state === "done"
              ? run.text
              : (nothing ?? helper)}{" "}
          {run.state === "done" && onUndo && (
            <button type="button" onClick={onUndo} className={textButton}>
              Undo
            </button>
          )}
        </p>
      )}
      <p role="status" aria-live="polite" className="sr-only">
        {said}
      </p>
    </div>
  );
}

const without = (keys: ReadonlySet<string>, gone: Iterable<string>) => {
  const next = new Set(keys);
  for (const key of gone) next.delete(key);
  return next;
};

/** The button of an event's photos, and which of them carry its mark. */
export function useCentredPhotos({
  screens,
  onScreens,
}: {
  screens: ScreenForm[];
  onScreens: (change: (screens: ScreenForm[]) => ScreenForm[]) => void;
}) {
  const runner = useRun();
  const [centred, setCentred] = useState<ReadonlySet<string>>(new Set());
  const [undo, setUndo] = useState<ReturnType<typeof placesNow> | null>(null);
  // The photos as they are now, for an answer that arrives after other edits.
  const latest = useRef(screens);
  useEffect(() => {
    latest.current = screens;
  });

  const pictures = toCentre(screens);
  const press = async () => {
    setUndo(null);
    const answer = await runner.start(pictures.length, (signal) =>
      askFocus(pictures, signal),
    );
    if (!answer) return;
    const places = placesFrom(latest.current, answer);
    if (places.size > 0) {
      setUndo(placesNow(latest.current, places.keys()));
      onScreens((now) => withPlaces(now, places));
      setCentred((now) => new Set([...now, ...places.keys()]));
    }
    runner.say(centredText(pictures.length, answer, places.size));
  };

  return {
    button: (
      <FacesButton
        runner={runner}
        label={FACES_TEXT.button}
        helper={FACES_TEXT.photosHelper}
        nothing={pictures.length === 0 ? FACES_TEXT.allPlaced : null}
        onPress={() => void press()}
        onUndo={
          undo
            ? () => {
                onScreens((now) => withPlaces(now, undo));
                setCentred((now) => without(now, undo.keys()));
                setUndo(null);
                runner.reset();
              }
            : undefined
        }
      />
    ),
    centred,
    /** The owner placed this one: it is no draft any more. */
    placed: (key: string) => setCentred((now) => without(now, [key])),
    /** Call when a save starts, and what it returns once it is saved. */
    saving: () => {
      const saved = centred;
      return () => {
        setCentred((now) => without(now, saved));
        setUndo(null);
        runner.reset();
      };
    },
  };
}

/** The same for the opening photo's points (design.md §14.32). */
export function useFacePoints({
  picture,
  points,
  onPoints,
}: {
  picture: Size | null;
  points: Point[];
  onPoints: (points: Point[]) => void;
}) {
  const runner = useRun();
  const confirm = useConfirm();
  const [drafted, setDrafted] = useState(false);
  const [undo, setUndo] = useState<Point[] | null>(null);
  const latest = useRef({ picture, points });
  useEffect(() => {
    latest.current = { picture, points };
  });

  const press = async () => {
    if (!picture) return;
    const replacing = points.length > 0;
    if (
      replacing &&
      !(await confirm({
        title: FACES_TEXT.ask(points.length),
        text: "Nothing is saved until you press Save, and you can undo it.",
        confirmLabel: "Replace",
        tone: "primary",
      }))
    )
      return;
    setUndo(null);
    const { url, width, height } = picture;
    const answer = await runner.start(1, (signal) =>
      askPoints({ url, width, height }, signal),
    );
    if (!answer) return;
    const now = latest.current;
    // Another photo has other faces.
    if (now.picture?.url !== url) return runner.reset();
    if (answer.length === 0) return runner.say(FACES_TEXT.noFace);
    if (!replacing && now.points.length > 0)
      return runner.say(FACES_TEXT.ownPoints);
    setUndo(now.points);
    onPoints(answer);
    setDrafted(true);
    runner.say(FACES_TEXT.points(answer.length));
  };

  return {
    button: (
      <FacesButton
        runner={runner}
        label={points.length > 0 ? FACES_TEXT.replace : FACES_TEXT.button}
        helper={FACES_TEXT.pointsHelper}
        onPress={() => void press()}
        onUndo={
          undo
            ? () => {
                onPoints(undo);
                setDrafted(false);
                setUndo(null);
                runner.reset();
              }
            : undefined
        }
      />
    ),
    mark: drafted && <AiDraftMark />,
    /** The owner changed the points: they are no draft any more. */
    placed: () => setDrafted(false),
    /** Another photo, or none: what was found belongs to the old one. */
    forget: () => {
      runner.cancel();
      setDrafted(false);
      setUndo(null);
      runner.reset();
    },
    saving: () => () => {
      setDrafted(false);
      setUndo(null);
      runner.reset();
    },
  };
}
