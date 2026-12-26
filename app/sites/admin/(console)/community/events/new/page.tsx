import type { Metadata } from "next";
import { CommunityNew } from "@/components/admin/community/pages";

export const metadata: Metadata = { title: "New event" };

// Always read fresh: it shows what is in the database right now.
export const dynamic = "force-dynamic";

export default function Page() {
  return <CommunityNew />;
}
