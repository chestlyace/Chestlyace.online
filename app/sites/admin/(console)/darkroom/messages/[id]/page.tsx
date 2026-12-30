import type { Metadata } from "next";
import { AnswerScreen } from "@/components/admin/darkroom/pages";

export const metadata: Metadata = { title: "Answer a message" };

export default async function Page({
  params,
}: PageProps<"/sites/admin/darkroom/messages/[id]">) {
  return <AnswerScreen rawId={(await params).id} />;
}
