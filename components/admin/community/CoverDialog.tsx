"use client";

import { Plus, Undo2 } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Button } from "@/components/shared/Button";
import { COVER_COLOUR, type Cover } from "@/lib/admin/certificateFile";
import { clampShare } from "@/lib/community/focus";
import { Dialog } from "../blog/Dialog";
import { AddButton, replaced } from "../blog/formParts";

const STEP = 0.01;
/** A smaller block was a tap, not a drag. */
const LEAST = 0.008;
const ADDED: Cover = { x: 0.4, y: 0.45, width: 0.2, height: 0.08 };

const between = (value: number, least: number, most: number) =>
  Math.round(Math.min(most, Math.max(least, value)) * 1000) / 1000;

/** Arrows move a block; with Shift they make it larger or smaller. */
export function coverByKey(cover: Cover, key: string, shift: boolean) {
  const by: Record<string, [number, number]> = {
    ArrowLeft: [-STEP, 0],
    ArrowRight: [STEP, 0],
    ArrowUp: [0, -STEP],
    ArrowDown: [0, STEP],
  };
  if (!by[key]) return null;
  const [across, down] = by[key];
  const { x, y, width, height } = cover;
  return shift
    ? {
        ...cover,
        width: between(width + across, STEP, 1 - x),
        height: between(height + down, STEP, 1 - y),
      }
    : {
        ...cover,
        x: between(x + across, 0, 1 - width),
        y: between(y + down, 0, 1 - height),
      };
}

const percent = (share: number) => `${share * 100}%`;
const placeOf = ({ x, y, width, height }: Cover) => ({
  left: percent(x),
  top: percent(y),
  width: percent(width),
  height: percent(height),
  background: COVER_COLOUR,
});

// What is private on a certificate, covered before anything is uploaded (design.md
// §14.31). The picture is only here, on a canvas, until "Use this picture".
export function CoverDialog({
  canvas,
  onUse,
  onClose,
}: {
  canvas: HTMLCanvasElement;
  onUse: (covers: Cover[]) => void;
  onClose: () => void;
}) {
  const [covers, setCovers] = useState<Cover[]>([]);
  const [drawing, setDrawing] = useState<Cover | null>(null);
  const [said, setSaid] = useState("");
  const start = useRef<{ x: number; y: number } | null>(null);
  const shown = useRef<HTMLCanvasElement>(null);
  const blocks = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    shown.current!.getContext("2d")!.drawImage(canvas, 0, 0);
  }, [canvas]);

  const pointOf = (event: PointerEvent<HTMLElement>) => {
    const box = shown.current!.getBoundingClientRect();
    return {
      x: clampShare((event.clientX - box.left) / box.width),
      y: clampShare((event.clientY - box.top) / box.height),
    };
  };
  const add = (cover: Cover) => {
    setCovers([...covers, cover]);
    setSaid(`Cover ${covers.length + 1} added`);
  };
  const lift = () => {
    if (drawing && drawing.width > LEAST && drawing.height > LEAST)
      add(drawing);
    start.current = null;
    setDrawing(null);
  };
  const removeLast = () => {
    setCovers(covers.slice(0, -1));
    setSaid(`Cover ${covers.length} removed`);
  };
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const next = coverByKey(covers[index], event.key, event.shiftKey);
    if (!next) return;
    event.preventDefault();
    setCovers(replaced(covers, index, next));
  };

  return (
    <Dialog wide title="Cover what is private" onClose={onClose}>
      <div className="grid gap-4">
        <p className="text-body">
          Cover the certificate number, any QR code or link, email addresses and
          signatures.
        </p>
        <p className="text-sm text-muted">
          Drag across each one. The picture stays in this browser until you use
          it, and only the covered one is uploaded.
        </p>
        <div
          onPointerDown={(event) => {
            if (event.button !== 0 || start.current) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            start.current = pointOf(event);
          }}
          onPointerMove={(event) => {
            const from = start.current;
            if (!from) return;
            const to = pointOf(event);
            setDrawing({
              x: Math.min(from.x, to.x),
              y: Math.min(from.y, to.y),
              width: Math.abs(to.x - from.x),
              height: Math.abs(to.y - from.y),
            });
          }}
          onPointerUp={lift}
          onPointerCancel={() => {
            start.current = null;
            setDrawing(null);
          }}
          className="relative mx-auto w-fit max-w-full cursor-crosshair touch-none overflow-hidden rounded-sm bg-surface select-none"
        >
          <canvas
            ref={shown}
            width={canvas.width}
            height={canvas.height}
            role="img"
            aria-label="The certificate"
            className="block max-h-[62dvh] max-w-full"
          />
          {covers.map((cover, index) => (
            <button
              key={index}
              ref={(node) => {
                blocks.current[index] = node;
              }}
              type="button"
              aria-label={`Cover ${index + 1}. Arrows move it, Shift with the arrows resizes it.`}
              onKeyDown={(event) => onKeyDown(event, index)}
              className="absolute cursor-crosshair ring-1 ring-[#a1a1a6]"
              style={placeOf(cover)}
            />
          ))}
          {drawing && (
            <span
              aria-hidden="true"
              className="absolute ring-1 ring-[#a1a1a6]"
              style={placeOf(drawing)}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AddButton
            icon={<Plus className="size-4" aria-hidden="true" />}
            onClick={() => {
              add(ADDED);
              requestAnimationFrame(() =>
                blocks.current[covers.length]?.focus(),
              );
            }}
          >
            Add a cover
          </AddButton>
          <AddButton
            icon={<Undo2 className="size-4" aria-hidden="true" />}
            disabled={covers.length === 0}
            onClick={removeLast}
          >
            Remove the last cover
          </AddButton>
        </div>
        <p role="status" className="sr-only">
          {said}
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="ghost" magnetic={false} onClick={onClose}>
            Cancel
          </Button>
          <Button magnetic={false} onClick={() => onUse(covers)}>
            Use this picture
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
