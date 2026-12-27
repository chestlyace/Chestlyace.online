import type { ReactNode } from "react";
import { getMessages } from "@/content/messages";
import { LanguageSuggestion } from "@/components/shared/LanguageSuggestion";
import type { Lang } from "@/lib/i18n";
import { languageLabels } from "@/lib/i18n/labels";
import { CommunityFooter, type FooterSocial } from "./CommunityFooter";
import { CommunityHeader } from "./CommunityHeader";
import { communitySites } from "./sites";

/** The site's header and footer around a page (design.md §14.29). */
export function CommunityChrome({
  lang,
  socials,
  children,
}: {
  lang: Lang;
  socials: readonly FooterSocial[];
  children: ReactNode;
}) {
  const m = getMessages(lang);
  const sites = communitySites(lang);
  return (
    <>
      <CommunityHeader
        sites={sites}
        labels={{
          home: m.chrome.brandHome,
          sites: m.chrome.sites,
          language: languageLabels(lang),
        }}
      />
      {lang === "en" && (
        <LanguageSuggestion labels={getMessages("fr").language.suggestion} />
      )}
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 flex-col outline-none"
      >
        {children}
      </main>
      <CommunityFooter lang={lang} sites={sites} socials={socials} />
    </>
  );
}
