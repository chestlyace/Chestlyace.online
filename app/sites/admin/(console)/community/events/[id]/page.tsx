import type { Metadata } from "next";
import { CommunityEdit } from "@/components/admin/community/pages";

export const metadata: Metadata = { title: "Edit" };

// Always read fresh: it shows what is in the database right now.
export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: PageProps<"/sites/admin/community/events/[id]">) {
  return <CommunityEdit rawId={(await params).id} />;
}
