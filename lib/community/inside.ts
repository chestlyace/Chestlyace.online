import type { Messages } from "@/content/messages";
import { format } from "@/lib/i18n/format";
import type { PublicCommunityEvent } from "./public";

// The last line of a badge's back (design.md §13.80): "15 photos and a story, plus meeting
// Someone". From the public event, so it counts only people who agreed. Pure.

type Holds = Pick<
  PublicCommunityEvent,
  "screens" | "video" | "story" | "people"
>;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function insideLine(
  { screens, video, story, people }: Holds,
  words: Messages["community"]["inside"],
): string {
  const parts = [
    ...(screens.length === 1 ? [words.photo] : []),
    ...(screens.length > 1
      ? [format(words.photos, { n: screens.length })]
      : []),
    ...(video ? [words.video] : []),
    ...(story ? [words.story] : []),
  ];
  if (parts.length === 0) return "";
  let inside =
    parts.length === 1
      ? parts[0]
      : format(words.and, {
          first: parts.slice(0, -1).join(", "),
          last: parts.at(-1)!,
        });
  if (parts.length === 1 && screens.length === 0 && people.length === 0)
    inside = format(words.only, { thing: inside });
  inside = capital(inside);
  if (people.length === 1)
    return format(words.meeting, {
      inside,
      name: people[0].name.split(/\s+/)[0],
    });
  return people.length > 1
    ? format(words.met, { inside, n: people.length })
    : inside;
}

/** What the main button says: the event opens on its photos, its video or its story. */
export const opensOn = ({ screens, video }: Holds) =>
  screens.length > 0 ? "stepInside" : video ? "watchIt" : "readIt";
