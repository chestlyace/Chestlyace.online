import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CommunityFooter } from "@/components/community/CommunityFooter";
import { getMessages } from "@/content/messages";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

// People in the photos can read what is done with them (design.md §14.18, D101).

describe.each([
  ["en", "/privacy", "Photos from events"],
  ["fr", "/fr/privacy", "Photos d’événements"],
] as const)("the privacy page in %s", (lang, path, heading) => {
  it("is linked from Community's footer", () => {
    const footer = renderToStaticMarkup(
      createElement(CommunityFooter, { lang, sites: [], socials: [] }),
    );
    expect(footer).toMatch(new RegExp(`href="https?://[^"/]+${path}"`));
  });

  it("speaks of the photos, and of where the site runs", () => {
    const { text } = getMessages(lang).blog.privacy;
    expect(text).toContain(`## ${heading}`);
    expect(text).toContain("Amazon Web Services");
    expect(text).not.toContain("Vercel");
  });
});
