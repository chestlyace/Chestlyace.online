"use client";

import { useState } from "react";
import type { Messages } from "@/content/messages/en";
import {
  LanguageSwitcher,
  type LanguageLabels,
} from "@/components/shared/LanguageSwitcher";
import type { Print as PrintData } from "@/lib/darkroom/data";
import { cn } from "@/lib/cn";
import { localizedPath } from "@/lib/i18n";
import { siteUrl } from "@/lib/sites";
import { useLang } from "@/components/shared/LangProvider";
import { Print } from "./Print";
import { Tray } from "./Tray";

// The whole page (design.md §13.91, §14.33): the red lamp, the tray to write in and the
// answers on their line. The cord turns the light on, and every colour follows.
export function Darkroom({
  words,
  languages,
  line,
  isOpen,
  prints,
  shown,
}: {
  words: Messages["darkroom"];
  languages: LanguageLabels;
  line: string;
  isOpen: boolean;
  prints: PrintData[];
  /** The answer this address is for: it comes first, with the light on. */
  shown?: PrintData;
}) {
  const lang = useLang();
  const [lit, setLit] = useState(Boolean(shown));
  const Title = shown ? "h2" : "h1";

  return (
    <main
      id="main"
      tabIndex={-1}
      className={cn("darkroom outline-none", lit && "lit")}
    >
      <div className="dr-room">
        <svg className="dr-lamp" viewBox="0 0 400 700" aria-hidden="true">
          <path className="dr-cone" d="M92 34h76l1414 3000H-988z" />
          <path className="dr-shade" d="M80 34 104 0h52l24 34z" />
          <path className="dr-bulb" d="M86 34h88v8H86z" />
        </svg>
        <LanguageSwitcher labels={languages} className="dr-language" />
        <button
          type="button"
          className="dr-cord"
          aria-label={lit ? words.lightOff : words.lightOn}
          onClick={() => setLit(!lit)}
        >
          <svg viewBox="0 0 56 118" aria-hidden="true">
            <path className="dr-string" d="M28-20v104" />
            <path className="dr-handle" d="M20 82h16l5 26H15z" />
          </svg>
        </button>

        {shown && (
          <div className="dr-shown">
            <Print print={shown} first />
          </div>
        )}

        <div className="dr-col">
          <Title className={cn("dr-title", shown && "dr-title-after")}>
            {shown ? (
              words.yourTurn
            ) : (
              <>
                {words.titleTop}
                <br />
                {words.titleBottom}
              </>
            )}
          </Title>
          <p className="dr-ask">{line}</p>
          {isOpen ? (
            <Tray words={words} />
          ) : (
            <p className="dr-closed">{words.closed}</p>
          )}
          <p className="dr-honest">{words.honest}</p>
        </div>
      </div>

      <section className="dr-hang" aria-labelledby="hung">
        <div className="dr-col">
          <h2 id="hung" className="dr-heading">
            {words.hung}
          </h2>
          <p>
            {prints.length === 0
              ? words.nothing
              : lit
                ? words.seeRed
                : words.seeColour}
          </p>
        </div>
        {prints.length ? (
          <div
            className="dr-line"
            tabIndex={0}
            role="region"
            aria-label={words.answers}
          >
            {prints.map((print) => (
              <Print key={print.code} print={print} />
            ))}
          </div>
        ) : (
          <div className="dr-line" aria-hidden="true">
            <div className="dr-bare">
              <i className="dr-peg" />
              <i className="dr-peg dr-peg-b" />
            </div>
          </div>
        )}
        <div className="dr-col">
          <a
            href={siteUrl("main", localizedPath("/", lang))}
            className="dr-ghost"
          >
            {words.home}
          </a>
        </div>
      </section>
    </main>
  );
}
