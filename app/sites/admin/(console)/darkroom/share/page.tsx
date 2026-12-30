import type { Metadata } from "next";
import { ShareScreen } from "@/components/admin/darkroom/pages";

export const metadata: Metadata = { title: "Share to a status" };

export default async function Page({
  searchParams,
}: PageProps<"/sites/admin/darkroom/share">) {
  const { message } = await searchParams;
  return (
    <ShareScreen rawId={typeof message === "string" ? message : undefined} />
  );
}
