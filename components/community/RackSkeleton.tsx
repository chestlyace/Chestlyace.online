"use client";

import { useLang } from "@/components/shared/LangProvider";
import { BADGE_SETS, badgeColours } from "@/lib/community/badgeLook";
import { LOADING } from "@/lib/i18n/ui";
import { cn } from "@/lib/cn";
import { Slot, Strap } from "./EventBadge";
import { weave } from "./marks";

// How far down each hangs, in svh; a phone shows the first three.
const DROPS = [22, 34, 16, 30, 20, 36];

/** The rack before its events are here (design.md §14.29): pattern badges, still. */
export function RackSkeleton() {
  const lang = useLang();
  return (
    <div
      aria-busy="true"
      className="rack-skeleton relative h-svh min-h-[600px] overflow-hidden bg-coal"
    >
      <span role="status" className="sr-only">
        {LOADING[lang]}
      </span>
      <div
        aria-hidden="true"
        className="absolute inset-0 flex justify-around px-3"
      >
        {DROPS.slice(0, BADGE_SETS.length).map((drop, index) => {
          const colours = badgeColours(index + 1);
          return (
            <div
              key={index}
              className={cn(
                "relative w-[27vw] max-w-[132px] min-[760px]:w-[12vw] min-[760px]:max-w-[176px]",
                index > 2 && "hidden min-[760px]:block",
              )}
            >
              <div className="relative" style={{ height: `${drop}svh` }}>
                <div className="absolute inset-0 overflow-hidden">
                  <Strap length={600} colours={colours} />
                </div>
              </div>
              <div
                className="relative aspect-[1/1.46] overflow-hidden rounded-[12px] shadow-float-lifted"
                style={{ background: colours.card }}
              >
                <div
                  className="h-1/2"
                  style={weave(
                    colours.strap,
                    colours.diamonds,
                    colours.centres,
                    32,
                  )}
                />
                <Slot />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
