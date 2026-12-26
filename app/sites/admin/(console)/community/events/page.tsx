import type { Metadata } from "next";
import { CommunityList } from "@/components/admin/community/pages";

export const metadata: Metadata = { title: "Community events" };

// Always read fresh: it shows what is in the database right now.
export const dynamic = "force-dynamic";

export default function Page() {
  return <CommunityList />;
}
