import {
  DRAG_AFTER,
  atRest,
  drag,
  isStill,
  nudge,
  release,
  step,
  type Hanging,
} from "@/lib/community/pendulum";

// Makes hanging badges swing (design.md §13.78): one animation loop for all of them,
// writing only `transform`, that stops when everything is still.

export type Body = Hanging & {
  /** Turns around the hook; the card inside it turns around its clip. */
  hang: HTMLElement;
  card: HTMLElement;
};

type Held = { body: Body; pointer: number; fromX: number; fromAngle: number };

export type Swinging = {
  /** Gives every badge a push, by its place in the list. */
  push: (by: (body: Body, index: number) => number) => void;
  /** Off-screen or behind something: nothing moves. */
  pause: (paused: boolean) => void;
  stop: () => void;
};

export function startSwinging(
  bodies: readonly Body[],
  card: { width: number; height: number },
  { still }: { still: boolean },
): Swinging {
  let frame = 0;
  let last = 0;
  let paused = false;
  let grabbed: Body | null = null;

  const paint = (body: Body) => {
    body.hang.style.transform = `rotate(${body.angle}rad)`;
    body.card.style.transform = `rotate(${body.clip}rad)`;
  };

  const tick = (now: number) => {
    const seconds = (now - last) / 1000;
    last = now;
    let moving = false;
    for (const body of bodies) {
      if (body !== grabbed) {
        step(body, body.strap, seconds);
        if (isStill(body)) Object.assign(body, atRest());
        else moving = true;
      }
      paint(body);
    }
    if (grabbed)
      for (const body of bodies)
        if (body !== grabbed) nudge(grabbed, body, card);
    frame = moving || grabbed ? requestAnimationFrame(tick) : 0;
  };

  const wake = () => {
    if (frame || still || paused || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const rest = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const abort = new AbortController();
  const { signal } = abort;
  document.addEventListener(
    "visibilitychange",
    () => (document.hidden ? rest() : wake()),
    { signal },
  );

  for (const body of bodies) {
    let held: Held | null = null;
    let dragged = false;
    let lastMove = 0;
    const { card: element } = body;

    element.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0) return;
        dragged = false;
        lastMove = event.timeStamp;
        held = {
          body,
          pointer: event.pointerId,
          fromX: event.clientX,
          fromAngle: body.angle,
        };
      },
      { signal },
    );
    window.addEventListener(
      "pointermove",
      (event) => {
        if (!held || event.pointerId !== held.pointer) return;
        const dx = event.clientX - held.fromX;
        if (!dragged && Math.abs(dx) < DRAG_AFTER) return;
        dragged = true;
        if (still) return;
        grabbed = body;
        drag(
          body,
          held.fromAngle,
          dx,
          body.strap + card.height / 2,
          (event.timeStamp - lastMove) / 1000,
        );
        lastMove = event.timeStamp;
        wake();
      },
      { signal },
    );
    const end = (event: PointerEvent) => {
      if (event.pointerId !== held?.pointer) return;
      held = null;
      if (grabbed !== body) return;
      grabbed = null;
      release(body);
      wake();
    };
    window.addEventListener("pointerup", end, { signal });
    window.addEventListener("pointercancel", end, { signal });
    // The end of a drag is not a tap. A key press has no `detail`.
    element.addEventListener(
      "click",
      (event) => {
        if (!dragged || event.detail === 0) return;
        dragged = false;
        event.preventDefault();
        event.stopPropagation();
      },
      { signal, capture: true },
    );
    // A link would otherwise be dragged as an address.
    element.addEventListener("dragstart", (event) => event.preventDefault(), {
      signal,
    });
  }

  // Badges that start to one side are there before the first frame.
  if (!still && bodies.some((body) => !isStill(body))) {
    bodies.forEach(paint);
    wake();
  }

  return {
    push(by) {
      if (still || paused) return;
      bodies.forEach((body, index) => {
        if (body !== grabbed) body.speed += by(body, index);
      });
      wake();
    },
    pause(value) {
      paused = value;
      if (paused) rest();
      else wake();
    },
    stop() {
      rest();
      abort.abort();
    },
  };
}
