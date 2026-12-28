"use client";

import { Plus, ScanFace, Trash2 } from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import type { WallFace } from "@/db/schema";
import { FocusBrackets } from "@/components/community/marks";
import { Button } from "@/components/shared/Button";
import type { FocusedPicture } from "@/lib/admin/communityForm";
import { COMMUNITY_LIMITS } from "@/lib/admin/schemas";
import { resizedUrl } from "@/lib/cloudinary";
import { cropBox } from "@/lib/community/crop";
import {
  FACE_SIZE,
  FOCUS_SIZE,
  byView,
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
// first. `HeroPoints` is the same control with several points, and `WallFaces` gives each of
// them a size too.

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
  range = FOCUS_SIZE,
  onSize,
  name,
}: {
  value?: number;
  range?: { min: number; max: number };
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
        min={range.min * 100}
        max={range.max * 100}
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

function Crops({
  picture,
}: {
  picture: FocusedPicture & { viewX?: number; viewY?: number };
}) {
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
              objectPosition: focusPosition(byView(picture), ratio),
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
  mark,
}: {
  picture: FocusedPicture & {
    focusSize?: number;
    viewX?: number;
    viewY?: number;
  };
  onPoint: (point: Point) => void;
  /** Where the brackets' size can be set too. */
  onSize?: (size: number) => void;
  onReset?: () => void;
  /** Whose focus point: "picture 3". */
  name: string;
  crops?: boolean;
  /** "AI draft", while the point is one (design.md §13.89). */
  mark?: ReactNode;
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
        {mark && <div>{mark}</div>}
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
      {mark && <div>{mark}</div>}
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

// ---- several points: the opening photo, the wall's faces ----------------------------

type Several<P extends Point> = {
  picture: FocusedPicture;
  points: P[];
  onPoints: (points: P[]) => void;
  /** The most there can be. */
  most: number;
  /** What a tap adds. */
  made: (point: Point) => P;
  /** What a point stands for. */
  noun: "Point" | "Face";
  /** The square drawn around one; the same small one for all when it's left out. */
  around?: (point: P) => { x: number; y: number; size: `${number}%` };
  /** What can be changed about the chosen one, under the picture. */
  more?: (point: P, index: number, change: (point: P) => void) => ReactNode;
};

function ManyPoints<P extends Point>({
  picture,
  points,
  onPoints,
  most,
  made,
  noun,
  around,
  more,
}: Several<P>) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const full = points.length >= most;
  const what = noun.toLowerCase();

  const add = (point: Point, focus: boolean) => {
    if (full) return;
    onPoints([...points, made(point)]);
    setChosen(points.length);
    setSaid(`${noun} ${points.length + 1} added, ${pointText(point)}`);
    if (focus)
      requestAnimationFrame(() => buttons.current[points.length]?.focus());
  };
  const change = (index: number, next: P) =>
    onPoints(points.map((point, i) => (i === index ? next : point)));
  const remove = (index: number) => {
    onPoints(points.filter((_, i) => i !== index));
    setChosen(null);
    setSaid(`${noun} ${index + 1} removed`);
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
        {around &&
          points.map((point, index) => (
            <FocusBrackets key={index} {...around(point)} />
          ))}
        {points.map((point, index) => (
          <button
            key={index}
            type="button"
            ref={(node) => {
              buttons.current[index] = node;
            }}
            aria-label={`${noun} ${index + 1}, ${pointText(point)}`}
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
              change(index, { ...point, ...next });
              setSaid(pointText(next));
            }}
            className={cn(
              "absolute size-9 -translate-1/2 rounded-sm",
              chosen === index && "bg-[#ffc928]/35 ring-2 ring-white",
            )}
            style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
          >
            {around ? (
              <span className="mx-auto grid size-6 place-items-center rounded-full bg-black/70 text-sm font-medium text-white">
                {index + 1}
              </span>
            ) : (
              <FocusBrackets x={0.5} y={0.5} size={30} />
            )}
          </button>
        ))}
      </div>
      {chosen !== null &&
        points[chosen] &&
        more?.(points[chosen], chosen, (next) => change(chosen, next))}
      <div className="flex flex-wrap items-center gap-2">
        <AddButton
          icon={<Plus className="size-4" aria-hidden="true" />}
          disabled={full}
          onClick={() => add(CENTRE, true)}
        >
          Add a {what}
        </AddButton>
        <AddButton
          icon={<Trash2 className="size-4" aria-hidden="true" />}
          disabled={chosen === null}
          onClick={() => chosen !== null && remove(chosen)}
        >
          Remove this {what}
        </AddButton>
        <p className="text-sm text-muted">
          {points.length} of {most}
        </p>
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
}

function PointsControl<P extends Point>(props: Several<P>) {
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

export const HeroPoints = (
  props: Pick<Several<Point>, "picture" | "points" | "onPoints">,
) => (
  <PointsControl
    {...props}
    most={COMMUNITY_LIMITS.heroPoints}
    made={(point) => point}
    noun="Point"
  />
);

/** The square the wall cuts around a face. */
const faceBox = (picture: FocusedPicture, { x, y, size }: WallFace) =>
  cropBox({ ...picture, focusX: x, focusY: y }, 1, { share: size });

/** A frame of the wall as it will be, cut here so that a slider asks for no new file. */
function FacePreview({
  picture,
  face,
}: {
  picture: FocusedPicture;
  face: WallFace;
}) {
  const box = faceBox(picture, face);
  return (
    <span className="relative block size-20 overflow-hidden rounded-sm bg-surface">
      {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized */}
      <img
        src={resizedUrl(picture.url, 1100)}
        alt=""
        className="absolute max-w-none"
        style={{
          width: `${(picture.width / box.width) * 100}%`,
          left: `${(-box.x / box.width) * 100}%`,
          top: `${(-box.y / box.height) * 100}%`,
        }}
      />
    </span>
  );
}

/** Up to three faces of a picture for the home page's wall, each with its size. */
export function WallFaces({
  picture,
  faces,
  onFaces,
  name,
}: {
  picture: FocusedPicture;
  faces: WallFace[];
  onFaces: (faces: WallFace[]) => void;
  /** Whose faces: "photo 3". */
  name: string;
}) {
  const previews = faces.length > 0 && (
    <div className="flex gap-3">
      {faces.map((face, index) => (
        <figure key={index}>
          <FacePreview picture={picture} face={face} />
          <figcaption className="mt-1 text-sm text-muted">
            Face {index + 1}
          </figcaption>
        </figure>
      ))}
    </div>
  );
  return (
    <div className="grid gap-3">
      <PointsControl
        picture={picture}
        points={faces}
        onPoints={onFaces}
        most={COMMUNITY_LIMITS.wallFaces}
        made={(point) => ({ ...point, size: FACE_SIZE.usual })}
        noun="Face"
        around={(face) => {
          const box = faceBox(picture, face);
          return {
            x: (box.x + box.width / 2) / picture.width,
            y: (box.y + box.height / 2) / picture.height,
            size: `${(box.height / picture.height) * 100}%`,
          };
        }}
        more={(face, index, change) => (
          <div className="flex flex-wrap items-end gap-4">
            <FacePreview picture={picture} face={face} />
            <div className="min-w-48 flex-1">
              <FrameSlider
                value={face.size}
                range={FACE_SIZE}
                onSize={(size) => change({ ...face, size })}
                name={`face ${index + 1} of ${name}`}
              />
            </div>
          </div>
        )}
      />
      {previews}
    </div>
  );
}
