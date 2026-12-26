"use client";

import { ChevronDown } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import {
  LanguageSwitcher,
  type LanguageLabels,
} from "@/components/shared/LanguageSwitcher";
import { Link } from "@/components/shared/Link";
import { cn } from "@/lib/cn";
import type { SiteEntry } from "./sites";

// The Community header (design.md §14.29): the logo, the language and the list of sites.
// Under 480px the language moves into that list.
export function CommunityHeader({
  sites,
  labels,
}: {
  sites: readonly SiteEntry[];
  labels: { home: string; sites: string; language: LanguageLabels };
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const header = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // A disclosure: Escape, a tap outside or focus leaving closes it.
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <header
      ref={header}
      data-ground="white"
      className="fixed top-3 left-1/2 z-40 flex h-[58px] w-[min(560px,calc(100%-24px))] -translate-x-1/2 items-center gap-2 rounded-full bg-white pr-1.5 pl-2.5 text-ink shadow-float"
    >
      <Link
        href="/"
        aria-label={labels.home}
        className="flex h-11 items-center gap-2.5 rounded-full pr-2"
      >
        <Image
          src="/brand/logo.png"
          alt=""
          width={36}
          height={36}
          priority
          className="size-9 rounded-full"
        />
        <span className="pt-[3px] font-display text-[23px] leading-none whitespace-nowrap uppercase">
          Chestly Ace
        </span>
      </Link>
      <LanguageSwitcher
        labels={labels.language}
        className="ml-auto hidden min-[480px]:block"
      />
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
        className="pill ml-auto min-h-[46px] bg-sun pr-3.5 pl-[18px] text-ink min-[480px]:ml-0"
      >
        {labels.sites}
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.8}
          className={cn(
            "size-[22px] transition-transform duration-200 motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div
        id={menuId}
        hidden={!open}
        className="absolute top-[66px] right-0 w-[230px] rounded-[22px] bg-white p-2 shadow-float-lifted"
      >
        <ul>
          {sites.map((site) => (
            <li key={site.key}>
              <Link
                href={site.href}
                aria-current={site.current ? "true" : undefined}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex min-h-12 items-center rounded-[14px] px-3.5 font-bold",
                  site.current ? "bg-green text-white" : "hover:bg-pale",
                )}
              >
                {site.label}
              </Link>
            </li>
          ))}
        </ul>
        <LanguageSwitcher
          labels={labels.language}
          className="mt-1 border-t border-ink/10 px-1.5 pt-1 min-[480px]:hidden"
        />
      </div>
    </header>
  );
}
