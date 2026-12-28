import {
  getCommunitySettings,
  updateCommunitySettings,
  type Row,
} from "@/lib/admin/api";
import { warmAfterSave } from "@/lib/warm/afterSave";
import { publishedCommunity } from "../revalidate";
import { defineTool, refuse, type AnyTool } from "../tool";
import { settingsData, withFrench } from "./creatives";
import { resourceTools } from "./resources";

// The Community site's tools (docs/mcp.md §5, D98): the events, with the same generated
// tools as the other lists, and the home page's photo and wording. Two rules are its own:
// a new event is always a draft, and only the owner says that a person agreed to be shown
// (lib/community/people.ts: every write that does not come from the admin is an agent's).

/** A list is no place for people: an agent sees how many there are, and `_get` who. */
const withoutPeople = ({ people, ...row }: Row): Row => ({
  ...row,
  peopleCount: Array.isArray(people) ? people.length : 0,
});

const settingsGet = defineTool({
  name: "community_settings_get",
  title: "Read the Community home page's wording",
  description:
    "The Community home page's opening photo, the points its camera finds, the city names and the wording, with the French beside it. A text that is null uses the built-in wording.",
  scope: "read",
  write: false,
  input: {},
  async run(_args, { db }) {
    return {
      summary: "Read the Community settings",
      data: await getCommunitySettings(db),
    };
  },
});

const settingsUpdate = defineTool({
  name: "community_settings_update",
  title: "Change the Community home page's wording",
  description:
    "Changes what you send in `data`; the rest stays. It shows on the site at once.",
  scope: "write",
  write: true,
  input: { data: settingsData("community_settings") },
  async run({ data }, { db }) {
    const current = await getCommunitySettings(db);
    const result = await updateCommunitySettings(db, withFrench(current, data));
    if (!result.ok) refuse(result, "Community settings");
    publishedCommunity();
    warmAfterSave("community-settings", result.row);
    return { summary: "Changed the Community settings", data: result.row };
  },
});

export const communityTools: AnyTool[] = [
  ...resourceTools("community-events", {
    alwaysDraft: true,
    listed: withoutPeople,
    about:
      "`part` is how the owner took part (`volunteer`, `attendee`, `ambassador`, `speaker`, `organiser`, or null) and hangs as a ribbon under the badge; `partFr` is its French, 16 characters at most, which `volunteer` does not need. When `part` changes, send the `partFr` that goes with it, or null. `role` is what the owner did there; publishing needs a `part` or a `role`. Leave `agreed` out of every person: only the owner can say, in the admin, that a person agreed to be shown. Send each person's `id` back to keep them; one whose name, text, picture or link changes goes back to not agreed. `certificate` is the one certificate of the event, or null: upload only a picture whose private parts (its number, any QR code or link, email addresses, signatures) are already covered, copy the words from the certificate itself, and never guess `as`, what the paper says the owner was: leave it out when the paper doesn't say, and never take it from `part`. `word` is the centre and the size, from 0 to 1, of the word to circle, often that same one. With `shown` false it is kept and is nowhere on the site. A shown certificate is enough to publish an event.",
  }),
  settingsGet,
  settingsUpdate,
];
