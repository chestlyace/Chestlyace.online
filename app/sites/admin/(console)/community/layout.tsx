import { communityFontVariables } from "@/lib/fontsCommunity";

// The badge's fonts are loaded on these screens only (design.md §13.76).
export default function CommunityLayout({
  children,
}: LayoutProps<"/sites/admin/community">) {
  return <div className={communityFontVariables}>{children}</div>;
}
