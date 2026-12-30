import { communityFontVariables } from "@/lib/fontsCommunity";

// The status picture is drawn with the page's own fonts (design.md §13.93).
export default function DarkroomLayout({
  children,
}: LayoutProps<"/sites/admin/darkroom">) {
  return <div className={communityFontVariables}>{children}</div>;
}
