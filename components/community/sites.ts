import { getMessages } from "@/content/messages";
import { localizedPath, type Lang } from "@/lib/i18n";
import { PUBLIC_SITE_KEYS, siteUrl, type PublicSiteKey } from "@/lib/sites";

export type SiteEntry = {
  key: PublicSiteKey;
  label: string;
  href: string;
  current: boolean;
};

/** Dev · Creatives · Community · Blog, each in the page's language (design.md §14.29). */
export function communitySites(lang: Lang): SiteEntry[] {
  const names = getMessages(lang).chrome.siteNames;
  const home = localizedPath("/", lang);
  return PUBLIC_SITE_KEYS.map((key) => ({
    key,
    label: names[key],
    href: key === "community" ? home : siteUrl(key, home),
    current: key === "community",
  }));
}
