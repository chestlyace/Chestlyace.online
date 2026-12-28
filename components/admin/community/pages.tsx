import { notFound } from "next/navigation";
import { EditorHeader } from "@/components/admin/EditorHeader";
import { ResourceList } from "@/components/admin/ResourceList";
import { getCommunitySettings } from "@/lib/admin/api";
import { requireSession } from "@/lib/admin/auth";
import { creativesEventFromRow } from "@/lib/admin/communityForm";
import type { AdminRow } from "@/lib/admin/config";
import { loadEntry, loadList } from "@/lib/admin/pages";
import { findEditable } from "@/lib/admin/resources";
import { parseId } from "@/lib/admin/route";
import { getCommunityPreview } from "@/lib/community/preview";
import { bedrockRegion } from "@/lib/bedrock";
import { getDb } from "@/lib/db";
import { rekognitionRegion } from "@/lib/rekognition";
import { EventEditor } from "./EventEditor";
import { EventPreview } from "./EventPreview";
import { SettingsEditor } from "./SettingsEditor";

// The Community group's screens (design.md §14.31–14.32). Each page file is one line.

const EVENTS = "community-events";

const Title = ({ id }: { id: string }) => {
  const resource = findEditable(id)!;
  return (
    <>
      <h1 className="text-title text-foreground">{resource.label}</h1>
      <p className="mt-2 mb-8 text-body text-muted">{resource.description}</p>
    </>
  );
};

/** Whether "Centre on faces" is offered (design.md §13.89). */
const canFindFaces = () => rekognitionRegion(process.env) !== null;
/** Whether "Draft with AI" can be pressed. Its region finds faces too. */
const canDraft = () => bedrockRegion(process.env) !== null;

/** The photography events, drafts included, to start from. */
const creativesEvents = async () =>
  ((await loadList("photography"))?.rows ?? []).map(creativesEventFromRow);

export async function CommunityList() {
  const loaded = await loadList(EVENTS);
  if (!loaded) notFound();
  return (
    <>
      <Title id={EVENTS} />
      <ResourceList resourceId={EVENTS} initial={loaded.rows} />
    </>
  );
}

export async function CommunityNew() {
  return (
    <>
      <EditorHeader resource={findEditable(EVENTS)!} title="New event" />
      <EventEditor
        creatives={await creativesEvents()}
        faces={canFindFaces()}
        drafting={canDraft()}
      />
    </>
  );
}

export async function CommunityEdit({ rawId }: { rawId: string }) {
  const [loaded, creatives] = await Promise.all([
    loadEntry(EVENTS, rawId),
    creativesEvents(),
  ]);
  if (!loaded) notFound();
  const { config, resource, row } = loaded;
  return (
    <>
      <EditorHeader
        resource={resource}
        title={`Edit ${config.row(row).title}`}
      />
      <EventEditor
        key={String(row.id)}
        row={row}
        creatives={creatives}
        faces={canFindFaces()}
        drafting={canDraft()}
      />
    </>
  );
}

export async function CommunityPreview({
  rawId,
  lang,
}: {
  rawId: string;
  lang: "en" | "fr";
}) {
  // Asked here too, not only in the layout: this page has people who have not agreed.
  await requireSession();
  const id = parseId(rawId);
  const event = id && (await getCommunityPreview(getDb(), id, lang));
  if (!event) notFound();
  return <EventPreview event={event} id={id} lang={lang} />;
}

export async function CommunitySettingsScreen() {
  const settings = await getCommunitySettings(getDb());
  return (
    <>
      <Title id="community-settings" />
      <SettingsEditor
        row={{ id: 1, ...settings } as AdminRow}
        faces={canFindFaces()}
      />
    </>
  );
}
