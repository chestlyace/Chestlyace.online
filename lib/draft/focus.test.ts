import { describe, expect, it } from "vitest";
import type { Face } from "@/lib/rekognition";
import { focusFrom, pointsFrom } from "./focus";

// Where the camera looks (content-schema.md §5b), from invented faces.

const WIDE = { width: 1500, height: 1000 };
/** A face by its middle and height; square in a 3:2 picture. */
const face = (
  x: number,
  y: number,
  height: number,
  more: Partial<Face> = {},
): Face => ({
  x: x - height / 3,
  y: y - height / 2,
  width: (height * 2) / 3,
  height,
  sharpness: 0.8,
  smiling: false,
  eyesOpen: true,
  covered: false,
  ...more,
});

describe("focusFrom", () => {
  it("stays at the centre with no face, and sets no size", () => {
    expect(focusFrom([], WIDE)).toEqual({
      x: 0.5,
      y: 0.5,
      note: { faces: 0, sharp: 0, smiling: 0, eyesClosed: 0 },
    });
  });

  it("looks at one face, with room around it", () => {
    expect(focusFrom([face(0.3, 0.4, 0.2)], WIDE)).toEqual({
      x: 0.3,
      y: 0.4,
      focusSize: 0.32,
      note: { faces: 1, sharp: 1, smiling: 0, eyesClosed: 0 },
    });
  });

  it("keeps the size between what the editor allows", () => {
    expect(focusFrom([face(0.5, 0.3, 0.02)], WIDE).focusSize).toBe(0.1);
    expect(focusFrom([face(0.5, 0.5, 0.9)], WIDE).focusSize).toBe(0.6);
  });

  it("frames a group a phone can show, at its middle", () => {
    const found = focusFrom(
      [face(0.4, 0.4, 0.15), face(0.5, 0.4, 0.15), face(0.6, 0.4, 0.15)],
      WIDE,
    );
    expect(found).toMatchObject({ x: 0.5, y: 0.4 });
    // From the first face's left edge to the last one's right, and the same room.
    expect(found.focusSize).toBeCloseTo(0.3 + 0.15 + 0.09, 2);
  });

  it("takes two of three when the third is too far", () => {
    const found = focusFrom(
      [face(0.2, 0.4, 0.2), face(0.32, 0.4, 0.19), face(0.9, 0.4, 0.18)],
      WIDE,
    );
    expect(found.x).toBeCloseTo(0.26, 2);
  });

  it("takes the best alone when nobody is near", () => {
    const found = focusFrom(
      [face(0.15, 0.4, 0.2), face(0.85, 0.4, 0.19)],
      WIDE,
    );
    expect(found).toMatchObject({ x: 0.15, y: 0.4, focusSize: 0.32 });
  });

  it("finds the main face of a crowd", () => {
    const crowd = Array.from({ length: 60 }, (_, i) =>
      face(0.05 + (i % 20) * 0.045, 0.6 + Math.floor(i / 20) * 0.1, 0.04),
    );
    const found = focusFrom([...crowd, face(0.7, 0.3, 0.16)], WIDE);
    expect(found).toMatchObject({ x: 0.7, y: 0.3 });
    expect(found.note.faces).toBe(61);
  });

  it("prefers a sharp face behind a blurred larger one", () => {
    const found = focusFrom(
      [
        face(0.2, 0.5, 0.35, { sharpness: 0.05 }),
        face(0.7, 0.4, 0.2, { sharpness: 0.9 }),
      ],
      WIDE,
    );
    expect(found).toMatchObject({ x: 0.7, y: 0.4 });
  });

  it("prefers open eyes, a smile and an uncovered face", () => {
    const at = (left: Partial<Face>, right: Partial<Face>) =>
      focusFrom([face(0.1, 0.4, 0.2, left), face(0.9, 0.4, 0.2, right)], WIDE)
        .x;
    expect(at({ eyesOpen: false }, {})).toBe(0.9);
    expect(at({}, { smiling: true })).toBe(0.9);
    expect(at({ covered: true }, {})).toBe(0.9);
  });

  it("stays inside the picture for a face cut by its edge", () => {
    const found = focusFrom(
      [{ ...face(0, 0, 0.3), x: -0.3, y: -0.3, width: 0.32, height: 0.32 }],
      WIDE,
    );
    expect(found).toMatchObject({ x: 0, y: 0 });
  });

  it("works on a tall picture", () => {
    expect(
      focusFrom([face(0.5, 0.25, 0.1)], { width: 1000, height: 1800 }),
    ).toMatchObject({ x: 0.5, y: 0.25, focusSize: 0.16 });
  });

  it("gives nothing but a point, a size and a note without positions", () => {
    const found = focusFrom([face(0.3, 0.4, 0.2, { smiling: true })], WIDE);
    expect(Object.keys(found).sort()).toEqual(["focusSize", "note", "x", "y"]);
    expect(Object.keys(found.note).sort()).toEqual([
      "eyesClosed",
      "faces",
      "sharp",
      "smiling",
    ]);
  });
});

describe("pointsFrom", () => {
  it("puts a point on each face, the largest first, up to the most", () => {
    const faces = Array.from({ length: 50 }, (_, i) =>
      face(0.5, 0.5, 0.01 + i * 0.001),
    );
    const points = pointsFrom([face(0.2, 0.3, 0.2), ...faces], 40);
    expect(points).toHaveLength(40);
    expect(points[0]).toEqual({ x: 0.2, y: 0.3 });
  });
});
