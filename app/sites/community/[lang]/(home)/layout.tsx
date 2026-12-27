import { notFound } from "next/navigation";
import { CommunityChrome } from "@/components/community/CommunityChrome";
import { getCachedCommunitySocials } from "@/lib/community/cache";
import { isLang } from "@/lib/i18n";
import { isHttpUrl } from "@/lib/links";

// The pages with the site's header and footer: all but an event's (design.md §14.30).
export default async function HomeLayout({
  children,
  params,
}: LayoutProps<"/sites/community/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const socials = await getCachedCommunitySocials();
  return (
    <CommunityChrome
      lang={lang}
      socials={socials.filter((social) => isHttpUrl(social.url))}
    >
      {children}
    </CommunityChrome>
  );
}
