import type { ReactNode } from "react";
import { getMessages } from "@/content/messages";
import { communityFontVariables } from "@/lib/fontsCommunity";
import { bebasNeue } from "@/lib/fontsDisplay";
import type { Lang } from "@/lib/i18n";
import { LangProvider } from "@/components/shared/LangProvider";
import { NavigationProgress } from "@/components/shared/NavigationProgress";
import { SkipLink } from "@/components/shared/SkipLink";
import { ShutterProvider } from "./Shutter";

// The Community site's document (design.md §13.76, §14.29): one look, so the theme choice
// is neither read nor changed, and `dark` is only there for shared pieces that ask for it.
// Scrolling is the browser's own.
export function CommunityDocument({
  lang,
  children,
}: {
  lang: Lang;
  children: ReactNode;
}) {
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
          <SkipLink label={getMessages(lang).chrome.skipToContent} />
          <ShutterProvider>{children}</ShutterProvider>
        </LangProvider>
      </body>
    </html>
  );
}
