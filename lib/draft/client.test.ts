import { describe, expect, it } from "vitest";
import {
  communityBody,
  emptyCommunityEvent,
  newScreen,
} from "@/lib/admin/communityForm";
import {
  askFocus,
  askPoints,
  centredText,
  placesFrom,
  placesNow,
  toCentre,
  withPlaces,
} from "./client";
import type { FocusOf } from "./faces";

// What "Centre on faces" changes in the form (design.md §13.89).

const size = (name: string) => ({
  url: `https://res.cloudinary.com/demo/image/upload/v1/${name}.webp`,
  width: 1500,
  height: 1000,
});
const found = (id: string, faces = 1): FocusOf => ({
  id,
  focusX: faces ? 0.3 : 0.5,
  focusY: faces ? 0.4 : 0.5,
  ...(faces ? { focusSize: 0.32 } : {}),
  note: { faces, sharp: 0, smiling: 0, eyesClosed: 0 },
});

describe("the photos of an event", () => {
  const plain = newScreen(size("a"), { alt: "A room", wall: "wide" });
  const sized = newScreen(size("b"), { focusSize: 0.5 });
  const byHand = newScreen(size("c"), { focusX: 0.8, focusY: 0.5 });
  const faceless = newScreen(size("d"));
  const screens = [plain, sized, byHand, faceless];
  const answer = [
    found(plain.key),
    found(sized.key),
    found(byHand.key),
    found(faceless.key, 0),
  ];

  it("asks only about those at the default centre", () => {
    expect(toCentre(screens).map(({ id }) => id)).toEqual([
      plain.key,
      sized.key,
      faceless.key,
    ]);
  });

  it("fills the point, and the size only where it was never set", () => {
    const next = withPlaces(screens, placesFrom(screens, answer));
    expect(next[0]).toEqual({
      ...plain,
      focusX: 0.3,
      focusY: 0.4,
      focusSize: 0.32,
    });
    expect(next[1]).toEqual({ ...sized, focusX: 0.3, focusY: 0.4 });
    // One placed by hand, also while it worked, and one without a face stay.
    expect(next.slice(2)).toEqual([byHand, faceless]);
  });

  it("changes nothing else of what is saved", () => {
    const form = { ...emptyCommunityEvent(), screens };
    form.have = { ...form.have, photos: true };
    const before = communityBody(form);
    const after = communityBody({
      ...form,
      screens: withPlaces(screens, placesFrom(screens, answer)),
    });
    expect({ ...after, screens: null }).toEqual({ ...before, screens: null });
    const words = (body: typeof before) =>
      (body.screens as Record<string, unknown>[]).map((screen) => ({
        ...screen,
        focusX: 0,
        focusY: 0,
        focusSize: 0,
      }));
    expect(words(after)).toEqual(words(before));
  });

  it("puts everything back, the unset size included", () => {
    const places = placesFrom(screens, answer);
    const before = placesNow(screens, places.keys());
    const back = withPlaces(withPlaces(screens, places), before);
    expect(back).toEqual(screens);
    expect(communityBody({ ...emptyCommunityEvent(), screens: back })).toEqual(
      communityBody({ ...emptyCommunityEvent(), screens }),
    );
  });

  it("follows a photo that was moved or removed meanwhile", () => {
    const now = [faceless, plain];
    const next = withPlaces(now, placesFrom(now, answer));
    expect(next.map(({ focusX }) => focusX)).toEqual([0.5, 0.3]);
  });

  it("says what happened", () => {
    expect(centredText(4, answer, 2)).toBe(
      "2 pictures centred, no face found in 1. Check them, then save.",
    );
    expect(centredText(2, [found("a")], 1)).toBe(
      "1 picture centred, 1 couldn't be read. Check them, then save.",
    );
    expect(centredText(1, [found("a", 0)], 0)).toBe(
      "No picture was centred, no face found in 1.",
    );
  });
});

describe("the call", () => {
  const live = () => new AbortController().signal;
  const reply = (status: number, body: unknown) => async () =>
    new Response(JSON.stringify(body), { status });

  it("reads the answer, and what went wrong", async () => {
    const pictures = [{ id: "a", ...size("a") }];
    expect(
      await askFocus(pictures, live(), reply(200, { pictures: [found("a")] })),
    ).toEqual({ ok: true, answer: [found("a")] });
    expect(
      await askPoints(
        size("a"),
        live(),
        reply(200, { points: [{ x: 0, y: 1 }] }),
      ),
    ).toEqual({ ok: true, answer: [{ x: 0, y: 1 }] });
    const problem = async (send: typeof fetch) => {
      const outcome = await askFocus(pictures, live(), send);
      return outcome.ok ? null : outcome.problem;
    };
    expect(await problem(reply(503, {}))).toBe("not-configured");
    expect(await problem(reply(502, {}))).toBe("failed");
    expect(await problem(reply(200, {}))).toBe("failed");
    expect(await problem(() => Promise.reject(new Error("off")))).toBe(
      "failed",
    );
  });

  it("knows a cancelled press", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(
      await askFocus([], controller.signal, () => Promise.reject(new Error())),
    ).toEqual({ ok: false, problem: "cancelled" });
  });
});
