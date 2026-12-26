import type { Metadata } from "next";
import { CommunityPreview } from "@/components/admin/community/pages";

export const metadata: Metadata = { title: "Preview" };

// Always read fresh: it shows what is in the database right now.
export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: PageProps<"/sites/admin/community/events/[id]/preview">) {
  const [{ id }, { lang }] = await Promise.all([params, searchParams]);
  return <CommunityPreview rawId={id} lang={lang === "fr" ? "fr" : "en"} />;
}
