// The colour of an answer's print (design.md §13.92): one of four, picked by the answer's
// code, so its print, its preview card and its status picture always match. White text on
// each has a contrast of at least 6.5:1.
export const TONES = ["#1d4ea8", "#0f6b45", "#8a2358", "#a13b10"] as const;

export function toneOf(code: string): string {
  let sum = 0;
  for (const char of code) sum += char.charCodeAt(0);
  return TONES[sum % TONES.length];
}
