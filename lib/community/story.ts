// Cutting a story into screens (design.md §13.84). One function for the page and for the
// editor's "4 screens so far". Pure; the result is plain text, escaped by React.

export const LONGEST_SCREEN = 230;
/** Under this many characters a screen is set in the display type. */
export const SHORT_SCREEN = 76;

export type StoryPart = { text: string; circled: boolean };
export type StoryScreen = { parts: StoryPart[]; short: boolean };

// Words between two stars, with no space just inside them: "2 * 3 * 4" is left alone.
const CIRCLED = /\*(?=\S)([^*]*[^*\s])\*/g;

function toParts(text: string): StoryPart[] {
  const parts: StoryPart[] = [];
  let from = 0;
  for (const match of text.matchAll(CIRCLED)) {
    if (match.index > from)
      parts.push({ text: text.slice(from, match.index), circled: false });
    parts.push({ text: match[1], circled: true });
    from = match.index + match[0].length;
  }
  if (from < text.length)
    parts.push({ text: text.slice(from), circled: false });
  return parts;
}

const shownLength = (text: string) => text.replace(CIRCLED, "$1").length;

/** A paragraph's sentences; one that ends inside a circled phrase is not cut there. */
function sentences(paragraph: string): string[] {
  const circled = [...paragraph.matchAll(CIRCLED)].map((match) => [
    match.index,
    match.index + match[0].length,
  ]);
  const found: string[] = [];
  let from = 0;
  // French puts a no-break space before ! ? and », which is not a place to cut.
  for (const end of paragraph.matchAll(/[.!?…]+[*"'”’)\]]*(?:\u00a0»)? /g)) {
    const at = end.index + end[0].length;
    if (circled.some(([start, stop]) => at > start && at < stop)) continue;
    found.push(paragraph.slice(from, at).trim());
    from = at;
  }
  if (from < paragraph.length) found.push(paragraph.slice(from).trim());
  return found;
}

const paragraphs = (story: string | null | undefined) =>
  (story ?? "")
    .replace(/\r\n?/g, "\n")
    .split(/\n[^\S\n]*\n\s*/)
    // Not \s: a no-break space stays one.
    .map((paragraph) => paragraph.replace(/[ \t\n]+/g, " ").trim())
    .filter(Boolean);

/** How a story begins, without its stars: for search results. */
export const firstSentence = (story: string | null | undefined): string =>
  (sentences(paragraphs(story)[0] ?? "")[0] ?? "").replace(CIRCLED, "$1");

export function storyScreens(story: string | null | undefined): StoryScreen[] {
  const texts = paragraphs(story).flatMap((paragraph) => {
    if (shownLength(paragraph) <= LONGEST_SCREEN) return [paragraph];
    const screens: string[] = [];
    for (const sentence of sentences(paragraph)) {
      const last = screens.at(-1);
      const joined = `${last} ${sentence}`;
      if (last !== undefined && shownLength(joined) <= LONGEST_SCREEN)
        screens[screens.length - 1] = joined;
      else screens.push(sentence);
    }
    return screens;
  });
  return texts.map((text) => ({
    parts: toParts(text),
    short: shownLength(text) < SHORT_SCREEN,
  }));
}
