import { requireSession } from "@/lib/admin/auth";
import "@/components/community/community.css";

// The owner's preview of an event is the site's own page, so it stands outside the
// admin's shell (design.md §14.31), behind the same session.
export default async function PreviewLayout({
  children,
}: LayoutProps<"/sites/admin">) {
  await requireSession();
  return children;
}
