"use client";

import { Plus, ScanFace, Trash2 } from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { FocusBrackets } from "@/components/community/marks";
import { Button } from "@/components/shared/Button";
import type { FocusedPicture } from "@/lib/admin/communityForm";
import { COMMUNITY_LIMITS } from "@/lib/admin/schemas";
import { resizedUrl } from "@/lib/cloudinary";
import {
  FOCUS_SIZE,
  clampShare,
  focusPosition,
  movedByKey,
  pointText,
  type Point,
} from "@/lib/community/focus";
import { cn } from "@/lib/cn";
import { useTouchLayout } from "@/lib/media";
import { Dialog } from "../blog/Dialog";
import { AddButton } from "../blog/formParts";

// Where the camera looks in a picture (design.md §13.87): tap or drag on the uncropped
// picture, or use the arrow keys. On a phone it opens the picture as wide as the screen
// first. `HeroPoints` is the same control with several points.

const CENTRE: Point = { x: 0.5, y: 0.5 };

/** What the page shows above the words (§13.82): 83% of a phone's and a laptop's screen. */
const CROPS = [
  { name: "Phone", ratio: 390 / 700 },
  { name: "Laptop", ratio: 1440 / 747 },
];

const pointAt = (event: PointerEvent<HTMLElement>, box: HTMLElement): Point => {
  const { left, top, width, height } = box.getBoundingClientRect();
  return {
    x: clampShare((event.clientX - left) / width),
    y: clampShare((event.clientY - top) / height),
  };
};

function Uncropped({ picture }: { picture: FocusedPicture }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized
    <img
      src={resizedUrl(picture.url, 1100)}
      width={picture.width}
      height={picture.height}
      alt=""
      draggable={false}
      className="pointer-events-none block h-auto max-h-[60dvh] w-auto max-w-full select-none"
    />
  );
}

/** The brackets as a share of the picture's height, where that can be set. */
const bracketShare = (size: number | undefined) =>
  `${(size ?? FOCUS_SIZE.usual) * 100}%` as const;

/** "How much to frame": the brackets follow while it moves. */
function FrameSlider({
  value = FOCUS_SIZE.usual,
  onSize,
  name,
}: {
  value?: number;
  onSize: (size: number) => void;
  name: string;
}) {
  const id = useId();
  const percent = Math.round(value * 100);
  return (
    <div className="w-full max-w-md">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        How much to frame<span className="sr-only"> in {name}</span>
      </label>
      <input
        id={id}
        type="range"
        min={FOCUS_SIZE.min * 100}
        max={FOCUS_SIZE.max * 100}
        step={1}
        value={percent}
        aria-valuetext={`${percent}% of the picture's height`}
        onChange={(event) => onSize(Number(event.target.value) / 100)}
        className="block h-11 w-full cursor-pointer accent-primary"
      />
    </div>
  );
}

function OnePoint({
  picture,
  size,
  onPoint,
  label,
}: {
  picture: FocusedPicture;
  size?: `${number}%`;
  onPoint: (point: Point) => void;
  label: string;
}) {
  const point = { x: picture.focusX, y: picture.focusY };
  const dragging = useRef(false);
  const onKeyDown = (event: KeyboardEvent) => {
    const next = movedByKey(point, event.key, event.shiftKey);
    if (!next) return;
    event.preventDefault();
    onPoint(next);
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(point.x * 100)}
      aria-valuetext={pointText(point)}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        dragging.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        onPoint(pointAt(event, event.currentTarget));
      }}
      onPointerMove={(event) => {
        if (dragging.current) onPoint(pointAt(event, event.currentTarget));
      }}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      className="relative w-fit max-w-full cursor-crosshair touch-none overflow-hidden rounded-sm bg-surface"
    >
      <Uncropped picture={picture} />
      <FocusBrackets {...point} size={size} />
    </div>
  );
}

function Crops({ picture }: { picture: FocusedPicture }) {
  return (
    <div className="flex items-end gap-3">
      {CROPS.map(({ name, ratio }) => (
        <figure key={name}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized */}
          <img
            src={resizedUrl(picture.url, 480)}
            alt=""
            className="h-20 rounded-sm bg-surface object-cover"
            style={{
              aspectRatio: ratio,
              objectPosition: focusPosition(picture, ratio),
            }}
          />
          <figcaption className="mt-1 text-sm text-muted">{name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export function FocusControl({
  picture,
  onPoint,
  onSize,
  onReset = () => onPoint(CENTRE),
  name,
  crops = true,
}: {
  picture: FocusedPicture & { focusSize?: number };
  onPoint: (point: Point) => void;
  /** Where the brackets' size can be set too. */
  onSize?: (size: number) => void;
  onReset?: () => void;
  /** Whose focus point: "picture 3". */
  name: string;
  crops?: boolean;
}) {
  const touch = useTouchLayout();
  const [open, setOpen] = useState(false);
  const label = `Focus point of ${name}`;
  const size = onSize && bracketShare(picture.focusSize);
  const slider = onSize && (
    <FrameSlider value={picture.focusSize} onSize={onSize} name={name} />
  );
  if (!touch)
    return (
      <div className="grid gap-3">
        <OnePoint
          picture={picture}
          size={size}
          onPoint={onPoint}
          label={label}
        />
        {slider}
        <p className="text-sm text-muted">
          Tap where the camera should focus, or use the arrow keys. That spot
          stays in view on every screen.
        </p>
        {crops && <Crops picture={picture} />}
      </div>
    );
  return (
    <div className="grid gap-3">
      <button
        type="button"
        aria-label={`Set the focus point of ${name}`}
        onClick={() => setOpen(true)}
        className="relative w-fit max-w-full overflow-hidden rounded-sm bg-surface"
      >
        <span className="block [&_img]:max-h-56">
          <Uncropped picture={picture} />
        </span>
        <FocusBrackets
          x={picture.focusX}
          y={picture.focusY}
          size={size ?? 36}
        />
        <span className="absolute right-2 bottom-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-black/70 px-3 text-sm font-medium text-white">
          <ScanFace className="size-4" aria-hidden="true" />
          Focus
        </span>
      </button>
      {open && (
        <Dialog
          title="Where should the camera look?"
          onClose={() => setOpen(false)}
        >
          <div className="grid gap-4">
            <div className="-mx-6 flex justify-center">
              <OnePoint
                picture={picture}
                size={size}
                onPoint={onPoint}
                label={label}
              />
            </div>
            {slider}
            {crops && <Crops picture={picture} />}
            <div className="flex justify-end gap-3">
              <Button variant="ghost" magnetic={false} onClick={onReset}>
                Reset
              </Button>
              <Button magnetic={false} onClick={() => setOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// ---- several points: the opening photo ----------------------------------------------

function ManyPoints({
  picture,
  points,
  onPoints,
}: {
  picture: FocusedPicture;
  points: Point[];
  onPoints: (points: Point[]) => void;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const full = points.length >= COMMUNITY_LIMITS.heroPoints;

  const add = (point: Point, focus: boolean) => {
    if (full) return;
    onPoints([...points, point]);
    setChosen(points.length);
    setSaid(`Point ${points.length + 1} added, ${pointText(point)}`);
    if (focus)
      requestAnimationFrame(() => buttons.current[points.length]?.focus());
  };
  const remove = (index: number) => {
    onPoints(points.filter((_, i) => i !== index));
    setChosen(null);
    setSaid(`Point ${index + 1} removed`);
    requestAnimationFrame(() =>
      buttons.current[Math.max(0, index - 1)]?.focus(),
    );
  };

  return (
    <div className="grid gap-3">
      <div
        onPointerDown={(event) => {
          // A tap on a point chooses it instead.
          if (
            event.button === 0 &&
            !(event.target as Element).closest("button")
          )
            add(pointAt(event, event.currentTarget), false);
        }}
        className="relative w-fit max-w-full cursor-crosshair touch-manipulation overflow-hidden rounded-sm bg-surface"
      >
        <Uncropped picture={picture} />
        {points.map((point, index) => (
          <button
            key={index}
            type="button"
            ref={(node) => {
              buttons.current[index] = node;
            }}
            aria-label={`Point ${index + 1}, ${pointText(point)}`}
            aria-pressed={chosen === index}
            onClick={() => setChosen(index)}
            onKeyDown={(event) => {
              if (event.key === "Delete" || event.key === "Backspace") {
                event.preventDefault();
                remove(index);
                return;
              }
              const next = movedByKey(point, event.key, event.shiftKey);
              if (!next) return;
              event.preventDefault();
              setChosen(index);
              onPoints(points.map((p, i) => (i === index ? next : p)));
              setSaid(pointText(next));
            }}
            className={cn(
              "absolute size-9 -translate-1/2 rounded-sm",
              chosen === index && "bg-[#ffc928]/35 ring-2 ring-white",
            )}
            style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
          >
            <FocusBrackets x={0.5} y={0.5} size={30} />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <AddButton
          icon={<Plus className="size-4" aria-hidden="true" />}
          disabled={full}
          onClick={() => add(CENTRE, true)}
        >
          Add a point
        </AddButton>
        <AddButton
          icon={<Trash2 className="size-4" aria-hidden="true" />}
          disabled={chosen === null}
          onClick={() => chosen !== null && remove(chosen)}
        >
          Remove this point
        </AddButton>
        <p className="text-sm text-muted">
          {points.length} of {COMMUNITY_LIMITS.heroPoints}
        </p>
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
}

export function HeroPoints(props: {
  picture: FocusedPicture;
  points: Point[];
  onPoints: (points: Point[]) => void;
}) {
  const touch = useTouchLayout();
  const [open, setOpen] = useState(false);
  if (!touch) return <ManyPoints {...props} />;
  const { points } = props;
  return (
    <div>
      <AddButton
        icon={<ScanFace className="size-4" aria-hidden="true" />}
        onClick={() => setOpen(true)}
      >
        {points.length === 0
          ? "Tap the faces"
          : `Change the faces (${points.length})`}
      </AddButton>
      {open && (
        <Dialog title="Tap each face" onClose={() => setOpen(false)}>
          <div className="grid gap-4">
            <ManyPoints {...props} />
            <div className="flex justify-end">
              <Button magnetic={false} onClick={() => setOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
