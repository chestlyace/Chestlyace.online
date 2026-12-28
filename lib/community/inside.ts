import type { Messages } from "@/content/messages";
import { format } from "@/lib/i18n/format";
import type { PublicCommunityEvent } from "./public";

// The last line of a badge's back (design.md §13.80): "15 photos and a story, plus meeting
// Someone". From the public event, so it counts only people who agreed. Pure.

type Holds = Pick<
  PublicCommunityEvent,
  "screens" | "video" | "story" | "people" | "certificate"
>;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function insideLine(
  { screens, video, story, people, certificate }: Holds,
  words: Messages["community"]["inside"],
): string {
  const parts = [
    ...(screens.length === 1 ? [words.photo] : []),
    ...(screens.length > 1
      ? [format(words.photos, { n: screens.length })]
      : []),
    ...(video ? [words.video] : []),
    ...(story ? [words.story] : []),
    ...(certificate ? [words.certificate] : []),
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

/** What the main button says: the event opens on its photos, its video, its story, or on
 * its name when a certificate is all there is. */
export function opensOn({ screens, video, story, certificate }: Holds) {
  if (screens.length > 0) return "stepInside";
  if (video) return "watchIt";
  return !story && certificate ? "lookInside" : "readIt";
}
