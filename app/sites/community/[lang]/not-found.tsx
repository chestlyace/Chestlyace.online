"use client";

import { useLang } from "@/components/shared/LangProvider";
import { Link } from "@/components/shared/Link";
import { COMMUNITY_NOT_FOUND } from "@/lib/i18n/ui";

// A plain 404; step 14b.5 draws the blank badge of design.md §14.29.
export default function NotFound() {
  const words = COMMUNITY_NOT_FOUND[useLang()];
  return (
    <div className="grid flex-1 content-center justify-items-start gap-6 px-[18px] py-32 min-[760px]:px-10">
      <h1 className="font-display text-[clamp(50px,14vw,112px)] leading-[0.9] text-sun uppercase">
        {words.title}
      </h1>
      <Link href="/" className="pill bg-sun text-ink">
        {words.back}
      </Link>
    </div>
  );
}
