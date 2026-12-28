import type {
  CommunityCertificate,
  CommunityPerson,
  CommunityScreen,
} from "@/db/schema";

// The rules that need the whole event, as it would be saved (docs/content-schema.md §5a,
// rules 1 and 2). They return messages by field, like the schema's. Pure: the editor uses
// them too.

export type EventToCheck = {
  badgeName?: string | null;
  role?: string | null;
  part?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  dateLabel?: string | null;
  screens?: readonly Pick<CommunityScreen, "alt">[];
  videoUrl?: string | null;
  story?: string | null;
  people?: readonly Pick<CommunityPerson, "name" | "photo">[];
  certificate?: Pick<CommunityCertificate, "shown"> | null;
  isPublished?: boolean;
};

export function eventProblems(event: EventToCheck): Record<string, string> {
  const problems: Record<string, string> = {};
  if (!event.startDate && !event.dateLabel)
    problems.startDate = "Enter the first day, or a date to show.";
  if (event.endDate) {
    if (!event.startDate) problems.endDate = "Enter the first day too.";
    else if (event.endDate < event.startDate)
      problems.endDate = "The last day can't be before the first.";
  }
  if (!event.isPublished) return problems;

  const { screens = [], people = [] } = event;
  if (!event.badgeName)
    problems.badgeName = "Enter the name on the badge before publishing.";
  if (!event.role && !event.part)
    problems.role =
      "Choose how you took part, or say what you did there, before publishing.";
  if (
    screens.length === 0 &&
    !event.videoUrl &&
    !event.story &&
    event.certificate?.shown !== true
  )
    problems.isPublished =
      "Add a picture, a video, a story or a certificate to show before publishing.";
  const picture = screens.findIndex((screen) => !screen.alt);
  if (picture >= 0)
    problems.screens = `Describe picture ${picture + 1} before publishing.`;
  // By number: this message may reach the Activity log, which never holds a name.
  const person = people.findIndex(({ photo }) => photo && !photo.alt);
  if (person >= 0)
    problems.people = `Describe the picture of person ${person + 1} before publishing.`;
  return problems;
}
