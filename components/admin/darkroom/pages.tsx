import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { AdminLink } from "@/components/admin/AdminLink";
import { getMessages } from "@/content/messages";
import { requireSession } from "@/lib/admin/auth";
import { creativesEventFromRow } from "@/lib/admin/communityForm";
import { loadList } from "@/lib/admin/pages";
import { parseId } from "@/lib/admin/route";
import {
  getMessage,
  getSettings,
  lastPhoto,
  listMessages,
} from "@/lib/darkroom/data";
import { getSenders } from "@/lib/darkroom/senders";
import { getDb } from "@/lib/db";
import type { Lang } from "@/lib/i18n";
import { AnswerEditor } from "./AnswerEditor";
import { MessageList } from "./MessageList";
import type { PhotoGroup } from "./PhotoPicker";
import { SettingsForm } from "./SettingsForm";
import { ShareBoard } from "./ShareBoard";
import type { StatusCopy } from "./StatusCanvas";

// The Darkroom group's screens (design.md §14.34). Messages are private, so each screen
// checks the session itself, on top of the shell's own check.

const Title = ({ children, text }: { children: string; text: string }) => (
  <>
    <h1 className="text-title text-foreground">{children}</h1>
    <p className="mt-2 mb-8 max-w-[60ch] text-body text-muted">{text}</p>
  </>
);

const Back = () => (
  <AdminLink
    href="/darkroom/messages"
    className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-sm text-body font-medium text-muted transition-colors duration-150 hover:text-foreground"
  >
    <ArrowLeft className="size-[1em]" aria-hidden="true" />
    Messages
  </AdminLink>
);

/** What the pictures say in each language, with the owner's own line where there is one. */
async function statusCopy(): Promise<Record<Lang, StatusCopy>> {
  const { line, lineFr } = await getSettings(getDb());
  const of = (lang: Lang, own: string | null): StatusCopy => {
    const { titleTop, titleBottom, statusTitle, statusInvite, line } =
      getMessages(lang).darkroom;
    return {
      words: { titleTop, titleBottom, statusTitle, statusInvite },
      line: own ?? line,
    };
  };
  return { en: of("en", line), fr: of("fr", lineFr) };
}

/** The owner's published photographs, by event, to put behind an answer. */
async function photoGroups(): Promise<PhotoGroup[]> {
  const rows = (await loadList("photography"))?.rows ?? [];
  return rows
    .map(creativesEventFromRow)
    .filter(({ isPublished, pictures }) => isPublished && pictures.length)
    .map(({ id, title, pictures }) => ({
      id,
      title,
      photos: pictures.map(({ url, alt }) => ({ url, alt })),
    }));
}

export async function MessagesScreen() {
  await requireSession();
  const db = getDb();
  const [messages, settings] = await Promise.all([
    listMessages(db),
    getSettings(db),
  ]);
  const senders = getSenders();
  return (
    <>
      <Title text="What people sent you from the Darkroom page. You never see who.">
        Messages
      </Title>
      <MessageList
        initial={messages}
        blockable={messages
          .map(({ id }) => id)
          .filter((id) => senders.canBlock(id))}
        open={settings.isOpen}
      />
    </>
  );
}

export async function AnswerScreen({ rawId }: { rawId: string }) {
  await requireSession();
  const id = parseId(rawId);
  const db = getDb();
  const message = id ? await getMessage(db, id) : null;
  if (!message) notFound();
  const [copy, groups, last] = await Promise.all([
    statusCopy(),
    photoGroups(),
    lastPhoto(db),
  ]);
  return (
    <>
      <Back />
      <h1 className="mb-8 text-title text-foreground">Answer it</h1>
      <AnswerEditor
        message={message}
        groups={groups}
        startPhoto={
          message.answer
            ? message.photoUrl
            : (last ?? groups[0]?.photos[0]?.url ?? null)
        }
        copy={copy.en}
      />
    </>
  );
}

export async function ShareScreen({ rawId }: { rawId?: string }) {
  await requireSession();
  const [messages, copy] = await Promise.all([
    listMessages(getDb()),
    statusCopy(),
  ]);
  const answered = messages.filter(({ status }) => status === "answered");
  const asked = rawId ? parseId(rawId) : null;
  return (
    <>
      <Back />
      <Title text="Post the picture first, then the link right after it. In a text status, the link shows as a card people can tap.">
        Share to your status
      </Title>
      <ShareBoard
        answered={answered}
        start={answered.some(({ id }) => id === asked) ? asked : null}
        copy={copy}
      />
    </>
  );
}

export async function SettingsScreen() {
  await requireSession();
  const settings = await getSettings(getDb());
  return (
    <>
      <Title text="The line on the Darkroom page, and the words that hold a message back.">
        Settings
      </Title>
      <SettingsForm
        initial={settings}
        builtIn={{
          line: getMessages("en").darkroom.line,
          lineFr: getMessages("fr").darkroom.line,
        }}
      />
    </>
  );
}
