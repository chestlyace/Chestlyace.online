import type { ReactNode } from "react";
import { getMessages } from "@/content/messages";
import { communityFontVariables } from "@/lib/fontsCommunity";
import { bebasNeue } from "@/lib/fontsDisplay";
import type { Lang } from "@/lib/i18n";
import { languageLabels } from "@/lib/i18n/labels";
import { LangProvider } from "@/components/shared/LangProvider";
import { LanguageSuggestion } from "@/components/shared/LanguageSuggestion";
import { NavigationProgress } from "@/components/shared/NavigationProgress";
import { SkipLink } from "@/components/shared/SkipLink";
import { CommunityFooter, type FooterSocial } from "./CommunityFooter";
import { CommunityHeader } from "./CommunityHeader";
import { communitySites } from "./sites";

// The Community site's document (design.md §13.76, §14.29): one look, so the theme choice
// is neither read nor changed, and `dark` is only there for shared pieces that ask for it.
// Scrolling is the browser's own.
export function CommunityDocument({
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
    <html
      lang={lang}
      data-site="community"
      data-scroll-behavior="smooth"
      className={`${bebasNeue.variable} ${communityFontVariables} dark`}
      style={{ colorScheme: "dark" }}
    >
      <body className="flex min-h-dvh flex-col overflow-x-clip bg-background font-body text-foreground antialiased">
        <LangProvider lang={lang}>
          <NavigationProgress />
          <SkipLink label={m.chrome.skipToContent} />
          <CommunityHeader
            sites={sites}
            labels={{
              home: m.chrome.brandHome,
              sites: m.chrome.sites,
              language: languageLabels(lang),
            }}
          />
          {lang === "en" && (
            <LanguageSuggestion
              labels={getMessages("fr").language.suggestion}
            />
          )}
          <main
            id="main"
            tabIndex={-1}
            className="flex flex-1 flex-col outline-none"
          >
            {children}
          </main>
          <CommunityFooter lang={lang} sites={sites} socials={socials} />
        </LangProvider>
      </body>
    </html>
  );
}
