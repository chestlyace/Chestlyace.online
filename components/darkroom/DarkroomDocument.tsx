import type { ReactNode } from "react";
import { getMessages } from "@/content/messages";
import { LangProvider } from "@/components/shared/LangProvider";
import { NavigationProgress } from "@/components/shared/NavigationProgress";
import { SkipLink } from "@/components/shared/SkipLink";
import { communityFontVariables } from "@/lib/fontsCommunity";
import { bebasNeue } from "@/lib/fontsDisplay";
import type { Lang } from "@/lib/i18n";

// The Darkroom site's document (design.md §13.91): one look in both themes, with the
// three fonts Community uses. No header, footer or menu of the other sites.
export function DarkroomDocument({
  lang,
  children,
}: {
  lang: Lang;
  children: ReactNode;
}) {
  return (
    <html
      lang={lang}
      data-site="darkroom"
      className={`${bebasNeue.variable} ${communityFontVariables} dark`}
      style={{ colorScheme: "dark" }}
    >
      <body className="flex min-h-dvh flex-col overflow-x-clip bg-background font-body text-foreground antialiased">
        <LangProvider lang={lang}>
          <NavigationProgress />
          <SkipLink label={getMessages(lang).chrome.skipToContent} />
          {children}
        </LangProvider>
      </body>
    </html>
  );
}
