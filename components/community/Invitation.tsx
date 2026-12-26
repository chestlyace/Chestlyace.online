"use client";

import { Mail } from "lucide-react";
import { useId, useState } from "react";
import { useLang } from "@/components/shared/LangProvider";
import type { Messages } from "@/content/messages";
import { EVENT_NAME_MOST, invitation } from "@/lib/community/invitation";
import { NEW_TAB } from "@/lib/i18n/ui";
import { Slot, Strap } from "./EventBadge";
import { weave } from "./marks";

const STRAP = { strap: "#0b4a2a", diamonds: "#ffc928", centres: "#04200f" };
const PATTERN = ["#0a1f13", "#ffc928", "#04200f"] as const;

// "Hang the next one here" (design.md §13.86): a badge the visitor writes on, and their
// own mail or WhatsApp to send it with.
export function Invitation({
  title,
  text,
  contact,
  words,
}: {
  title: string;
  text: string;
  contact: { email: string | null; whatsappNumber: string | null };
  words: Messages["community"]["invite"];
}) {
  const lang = useLang();
  const field = useId();
  const [name, setName] = useState("");
  const { message, email, whatsapp } = invitation(name, contact, words);
  return (
    <section
      id="invitation"
      data-ground="sun"
      aria-labelledby="invitation-title"
      className="overflow-hidden bg-sun px-[18px] pt-14 pb-[60px] text-ink min-[760px]:px-10 min-[760px]:pt-[110px] min-[760px]:pb-[90px]"
      style={{ scrollMarginTop: 0 }}
    >
      <div className="mx-auto grid max-w-[1100px] justify-items-center gap-[34px] min-[760px]:grid-cols-[auto_1fr] min-[760px]:items-center min-[760px]:gap-20">
        <div className="relative mt-[90px] w-[min(300px,82vw)] rotate-[-2.5deg] rounded-[20px] bg-white px-5 pt-11 pb-10 shadow-[0_18px_40px_rgb(60_40_0/0.3)]">
          <div className="absolute -top-[850px] left-1/2">
            <Strap length={842} colours={STRAP} scale={1.4} />
          </div>
          <Slot />
          <label htmlFor={field} className="block text-[15px] font-bold">
            {words.yourEvent}
          </label>
          <input
            id={field}
            value={name}
            maxLength={EVENT_NAME_MOST}
            placeholder={words.placeholder}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            className="w-full border-b-[3px] border-dashed border-leaf bg-transparent py-2 font-hand text-[34px] leading-[1.2] text-red placeholder:text-[#5f6b64] placeholder:opacity-100"
          />
          <dl className="mt-4 text-[15px] font-semibold">
            <dt className="font-bold text-leaf">{words.with}</dt>
            <dd>Chestly Ace</dd>
          </dl>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[22px] rounded-b-[20px]"
            style={weave(...PATTERN, 22)}
          />
        </div>
        <div className="grid w-full min-w-0 justify-items-start gap-4">
          <h2
            id="invitation-title"
            className="max-w-full font-display text-[clamp(62px,17vw,170px)] leading-[0.88] text-balance break-words uppercase min-[760px]:text-[clamp(62px,11vw,150px)]"
          >
            {title}
          </h2>
          <p className="max-w-[42ch] text-lg min-[760px]:text-xl">{text}</p>
          <div className="w-full max-w-[42rem] rounded-[14px] bg-white/55 px-4 py-3.5">
            <p className="text-[15px] font-bold">{words.messageLabel}</p>
            <p
              aria-live="polite"
              className="mt-1 text-base wrap-anywhere select-all"
            >
              {message}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {email && (
              <a href={email} className="pill bg-ink text-white">
                <Mail
                  aria-hidden="true"
                  strokeWidth={1.8}
                  className="size-[22px]"
                />
                {words.email}
              </a>
            )}
            {whatsapp && (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="pill ring-2 ring-ink ring-inset"
              >
                {words.whatsapp}
                <span className="sr-only"> ({NEW_TAB[lang]})</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
