import type { ReactNode } from "react";
import { fontVariables } from "@/lib/fonts";
import type { FooterLink } from "@/lib/chrome";
import { getMessages } from "@/content/messages";
import type { Lang } from "@/lib/i18n";
import type { SharedChromeSite } from "@/lib/sites";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { LangProvider } from "./LangProvider";
import { NavigationProgress } from "./NavigationProgress";
import { LanguageSuggestion } from "./LanguageSuggestion";
import { Providers } from "./Providers";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { SkipLink } from "./SkipLink";
import { ThemeSync } from "./ThemeSync";

// The <html> class and color-scheme are set by THEME_INIT_SCRIPT before
// hydration, hence suppressHydrationWarning.
export function SiteDocument({
  site,
  lang,
  footer,
  children,
}: {
  site: SharedChromeSite;
  /** The language of the page: the `<html lang>` and the chrome's links. */
  lang: Lang;
  /** The footer's Connect and Contact columns (main only, from the database). */
  footer?: { connect: readonly FooterLink[]; contact: readonly FooterLink[] };
  children: ReactNode;
}) {
  return (
    <html
      lang={lang}
      data-site={site}
      className={fontVariables}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col bg-background font-sans text-foreground antialiased">
        <LangProvider lang={lang}>
          <Providers>
            <ThemeSync />
            <NavigationProgress />
            <SkipLink label={getMessages(lang).chrome.skipToContent} />
            <SiteHeader site={site} lang={lang} />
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
            <SiteFooter
              site={site}
              lang={lang}
              connect={footer?.connect}
              contact={footer?.contact}
            />
          </Providers>
        </LangProvider>
      </body>
    </html>
  );
}
