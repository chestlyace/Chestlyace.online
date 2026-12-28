// The owner's words as the story (docs/content-schema.md §5b, rule 3). The model may only
// cut them into screens and circle at most two short phrases. What comes out is rebuilt from
// what was typed, so no letter of it can be the model's. Pure.

const MOST_CIRCLED = 2;
const LONGEST_CIRCLED = 6;
const EMPTY_LINE = /\n\s*\n/;

const even = (text: string) => text.replace(/\s+/g, " ").trim();

/** Where the answer cuts and where its stars are, by the letters before them. */
function marksOf(answer: string) {
  const cuts = new Set<number>();
  const stars: number[] = [];
  let letters = 0;
  for (const [part] of answer.matchAll(/\s+|\*|[^\s*]+/g))
    if (part === "*") stars.push(letters);
    else if (part.trim()) letters += part.length;
    else if (EMPTY_LINE.test(part)) cuts.add(letters);
  return { cuts, stars };
}

export type MarkedStory = { story: string; changed: boolean };

/** `changed` says that the model changed a word, so the story is as it was typed. */
export function markedStory(typed: string, answer: string): MarkedStory {
  const words = typed.trim();
  // Stars the owner typed are theirs: such a story may be cut, but gets no more of them.
  const owns = words.includes("*");
  const given = owns ? answer.replaceAll("*", "\0") : answer;
  if (even(owns ? answer : answer.replaceAll("*", "")) !== even(words))
    return { story: words, changed: true };

  const { cuts, stars } = marksOf(given);
  /** Each typed letter's place in the text. */
  const places = [...words.matchAll(/\S/g)].map(({ index }) => index);
  const opens = new Set<number>();
  const closes = new Set<number>();
  if (stars.length % 2 === 0)
    for (let i = 0; i < stars.length && opens.size < MOST_CIRCLED; i += 2) {
      const [from, to] = [stars[i], stars[i + 1]];
      if (to <= from) continue;
      const [start, end] = [places[from], places[to - 1] + 1];
      const phrase = words.slice(start, end);
      const cut = [...cuts].some((at) => at > from && at < to);
      const whole =
        !/[\p{L}\p{N}]/u.test(words[start - 1] ?? "") &&
        !/[\p{L}\p{N}]/u.test(words[end] ?? "");
      if (
        !cut &&
        whole &&
        !EMPTY_LINE.test(phrase) &&
        phrase.split(/\s+/).length <= LONGEST_CIRCLED
      ) {
        opens.add(start);
        closes.add(end);
      }
    }

  let story = "";
  let letters = 0;
  for (const { 0: part, index } of words.matchAll(/\s+|\S/g)) {
    if (!part.trim()) {
      story += cuts.has(letters) && !EMPTY_LINE.test(part) ? "\n\n" : part;
      continue;
    }
    story +=
      (opens.has(index) ? "*" : "") + part + (closes.has(index + 1) ? "*" : "");
    letters++;
  }
  return { story, changed: false };
}
