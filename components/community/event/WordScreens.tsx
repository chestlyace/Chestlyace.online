"use client";

import { ArrowUpRight, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/shared/LangProvider";
import { badgeColours } from "@/lib/community/badgeLook";
import type { EventPage, EventScreen } from "@/lib/community/screens";
import { playerUrl } from "@/lib/community/video";
import { resizedUrl } from "@/lib/cloudinary";
import { PERSON_WIDTH, POSTER_WIDTH } from "@/lib/community/imageWidths";
import { NEW_TAB } from "@/lib/i18n/ui";
import { cn } from "@/lib/cn";
import { Slot, Strap } from "../EventBadge";
import { FocusBrackets, weave } from "../marks";
import {
  AlbumLink,
  Heading,
  ICON,
  Line,
  OpeningWords,
  PATTERN,
  Tag,
  type EventWords,
} from "./parts";

// The video, story and person screens (design.md §13.84–13.85).

type Of<K> = Extract<EventScreen, { kind: K }>;

export function VideoScreen({
  screen,
  album,
  words,
  near,
}: {
  screen: Of<"video">;
  album: EventPage["album"];
  words: EventWords;
  near: boolean;
}) {
  const { opening, line, poster, video } = screen;
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (playing) player.current?.focus({ preventScroll: true });
  }, [playing]);
  return (
    <div
      className="event-video relative flex min-h-[100cqh] flex-col justify-end gap-5 pt-[84px]"
      style={weave(...PATTERN, 64)}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-b from-green/60 to-night/96 to-70%"
      />
      <div className="relative mr-[26px] ml-[18px] flex flex-1 items-center justify-center">
        <div className="relative aspect-video w-[min(100%,calc(54cqh*16/9),1100px)] overflow-hidden rounded-[14px] bg-[#060d09]">
          {playing ? (
            <iframe
              ref={player}
              src={playerUrl(video)}
              title={opening?.title ?? words.video}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 size-full"
            />
          ) : (
            <>
              {poster && near && (
                // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized
                <img
                  src={resizedUrl(poster.url, POSTER_WIDTH)}
                  alt=""
                  className="absolute inset-0 size-full object-cover opacity-80"
                />
              )}
              <FocusBrackets x={0.5} y={0.5} size={124} />
              <button
                type="button"
                aria-label={screen.play}
                onClick={() => setPlaying(true)}
                className="event-play absolute inset-0 m-auto grid size-[84px] place-items-center rounded-full bg-sun text-ink"
              >
                <Play aria-hidden="true" className="size-9 fill-current" />
              </button>
            </>
          )}
        </div>
      </div>
      <div className="event-words relative max-w-[1000px]">
        {opening ? (
          <OpeningWords opening={opening} />
        ) : (
          <Heading as="h2" size={{ across: 14.5, high: 18, most: 112 }}>
            {words.video}
          </Heading>
        )}
        {line && <Line>{line}</Line>}
        {opening && <AlbumLink album={album} className="mt-2" />}
      </div>
    </div>
  );
}

const FilmStrip = () => <div aria-hidden="true" className="event-strip" />;

export function TitleScreen({
  screen,
  album,
}: {
  screen: Of<"title">;
  album: EventPage["album"];
}) {
  return (
    <div className="flex min-h-[100cqh]" style={weave(...PATTERN, 64)}>
      <FilmStrip />
      <div className="event-words flex-1 justify-end bg-linear-to-b from-green/55 via-night/95 via-[52%] to-night to-70% pt-[90px]">
        {screen.note && <Tag>{screen.note}</Tag>}
        {screen.opening && <OpeningWords opening={screen.opening} />}
        <AlbumLink album={album} className="mt-2" />
      </div>
    </div>
  );
}

export function StoryScreen({
  screen,
  seen,
  still,
}: {
  screen: Of<"story">;
  seen: boolean;
  still: boolean;
}) {
  const { parts, short } = screen;
  // Each word's turn, counted through the whole screen.
  let turn = 0;
  const lit = (text: string) =>
    text.split(/( +)/).map((word, index) =>
      word.trim() ? (
        <span
          key={index}
          className="event-word"
          style={{ animationDelay: `${turn++ * 55 + 200}ms` }}
        >
          {word}
        </span>
      ) : (
        word
      ),
    );
  return (
    <div className="flex min-h-[100cqh] bg-night">
      <FilmStrip />
      <div className="flex min-w-0 max-w-[1150px] flex-1 flex-col items-start justify-center py-20 pr-[30px] pl-[18px] min-[760px]:pl-10">
        <p
          data-dim={(!still && !seen) || undefined}
          data-lit={(!still && seen) || undefined}
          className={cn(
            "event-tell max-w-full break-words",
            short
              ? "font-display text-[clamp(34px,min(15.5cqw,18cqh),150px)] leading-[0.9] text-balance text-sun uppercase"
              : "max-w-[24em] text-[clamp(20px,min(6.3cqw,8.5cqh),44px)] leading-[1.32] font-semibold text-pretty",
          )}
        >
          {/* Whole sentences for a screen reader, not one word at a time. */}
          <span className="sr-only">
            {parts.map(({ text }) => text).join("")}
          </span>
          <span aria-hidden="true">
            {parts.map(({ text, circled }, index) =>
              circled ? (
                <span
                  key={index}
                  className={cn(
                    "event-circled",
                    short ? "text-white" : "text-sun",
                  )}
                >
                  {lit(text)}
                </span>
              ) : (
                <span key={index}>{lit(text)}</span>
              ),
            )}
          </span>
        </p>
      </div>
    </div>
  );
}

export function PersonScreen({
  screen,
  badgeStyle,
  words,
  near,
  seen,
  still,
}: {
  screen: Of<"person">;
  badgeStyle: number;
  words: EventWords;
  near: boolean;
  seen: boolean;
  still: boolean;
}) {
  const lang = useLang();
  const { person, initials, hidden } = screen;
  return (
    <div
      data-lit={(seen && !still) || undefined}
      className="event-person relative flex min-h-[100cqh] flex-col justify-end overflow-hidden bg-night"
    >
      <div
        className="event-stage pointer-events-none"
        aria-hidden={!person.photo}
      >
        <div aria-hidden="true" className="event-beam" />
        <div className="event-sway pt-[104px]">
          <Strap length={104} colours={badgeColours(badgeStyle)} scale={1.33} />
          <div className="relative aspect-4/5 overflow-hidden rounded-[16px] bg-white shadow-[0_18px_40px_rgb(0_0_0/0.5)]">
            <Slot />
            <div
              className="absolute inset-x-2.5 top-[26px] bottom-2.5 grid place-items-center overflow-hidden rounded-[9px]"
              style={weave(...PATTERN, 36)}
            >
              {person.photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized
                <img
                  src={
                    near
                      ? resizedUrl(person.photo.url, PERSON_WIDTH)
                      : undefined
                  }
                  alt={person.photo.alt}
                  className="size-full object-cover"
                />
              ) : (
                <span className="rounded-[0.1em] bg-sun px-[0.2em] pt-[0.12em] font-display text-[calc(var(--badge)*0.42)] leading-[0.9] text-ink uppercase">
                  {initials}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="event-words relative max-w-[1000px]">
        {hidden && (
          <p
            lang="en"
            className="rounded-[8px] border-2 border-dashed border-sun bg-night/80 px-3 py-2 text-[15px] leading-[1.2] font-bold text-sun"
          >
            Draft: hidden until they say yes
          </p>
        )}
        <Tag>{words.met}</Tag>
        <Heading
          as="h2"
          size={{ across: 14.5, high: 17, most: 124 }}
          className="text-sun"
        >
          {person.name}
        </Heading>
        {person.who && (
          <p className="font-hand text-[clamp(26px,7cqw,40px)] leading-none">
            {person.who}
          </p>
        )}
        {person.how && <Line>{person.how}</Line>}
        {person.link && (
          <a
            href={person.link}
            target="_blank"
            rel="noopener noreferrer"
            className="pill mt-2 bg-sun text-ink"
          >
            {words.sayHello}
            <ArrowUpRight {...ICON} />
            <span className="sr-only"> ({NEW_TAB[lang]})</span>
          </a>
        )}
      </div>
    </div>
  );
}
