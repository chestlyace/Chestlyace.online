import { getMessages } from "@/content/messages";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { localizedPath, type Lang } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";
import { languageLabels } from "@/lib/i18n/labels";
import { NEW_TAB } from "@/lib/i18n/ui";
import { siteUrl } from "@/lib/sites";
import type { SiteEntry } from "./sites";

export type FooterSocial = { platform: string; url: string };

const LINK =
  "inline-flex min-h-11 items-center font-bold text-sun underline-offset-4 hover:underline";

// The Community footer (design.md §14.29): the giant name, still, the sites, the socials
// shown on Community, the privacy page (the blog's), the language and the © line.
export function CommunityFooter({
  lang,
  sites,
  socials,
}: {
  lang: Lang;
  sites: readonly SiteEntry[];
  socials: readonly FooterSocial[];
}) {
  const m = getMessages(lang).chrome;
  return (
    <footer className="bg-night px-[18px] pt-10 pb-12 text-[15px] min-[760px]:px-10">
      <div className="mx-auto grid max-w-[1100px] gap-4">
        <p
          aria-hidden="true"
          className="font-display text-[min(21vw,250px)] leading-[0.8] whitespace-nowrap text-sun uppercase select-none"
        >
          Chestly Ace
        </p>
        <nav aria-label={m.footer.nav} className="grid gap-1">
          <ul className="flex flex-wrap gap-x-6">
            {sites.map((site) => (
              <li key={site.key}>
                <a
                  href={site.href}
                  aria-current={site.current ? "true" : undefined}
                  className={LINK}
                >
                  {site.label}
                </a>
              </li>
            ))}
          </ul>
          {socials.length > 0 && (
            <ul className="flex flex-wrap gap-x-6">
              {socials.map((social) => (
                <li key={social.url}>
                  <a
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={LINK}
                  >
                    {social.platform}
                    <span className="sr-only"> ({NEW_TAB[lang]})</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-x-6">
          <p className="text-muted">
            {format(m.footer.copyright, { year: new Date().getFullYear() })}
          </p>
          <a
            href={siteUrl("blog", localizedPath("/privacy", lang))}
            className={LINK}
          >
            {getMessages(lang).blog.footer.privacy}
          </a>
          <LanguageSwitcher labels={languageLabels(lang)} className="-mx-2" />
        </div>
      </div>
    </footer>
  );
}
