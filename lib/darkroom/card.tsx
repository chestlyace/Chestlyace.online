import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CSSProperties, ReactNode } from "react";
import { ImageResponse } from "next/og";
import { getMessages } from "@/content/messages";
import { loadArt } from "@/lib/covers/render";
import type { Lang } from "@/lib/i18n";
import type { Print } from "./data";
import { CARD, cardVersion } from "./cardVersion";
import { printPhoto } from "./photo";

// A link's preview card (design.md §13.93): the invitation, or an answer's print with the
// answer left out, so there is a reason to tap. Everything that matters sits in the middle
// square, because some layouts crop to it.

const DISPLAY = "Bebas Neue";
const HAND = "Caveat Brush";
const PHOTO = { width: 556, height: 440 };

let fonts:
  | Promise<
      NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"]
    >
  | undefined;

function loadFonts() {
  fonts ??= Promise.all(
    ["BebasNeue-Regular.ttf", "CaveatBrush-Regular.ttf"].map((file) =>
      readFile(join(process.cwd(), "assets/og", file)),
    ),
  ).then(([display, hand]) => [
    { name: DISPLAY, data: display, weight: 400, style: "normal" },
    { name: HAND, data: hand, weight: 400, style: "normal" },
  ]);
  return fonts;
}

// By length: the renderer can't measure text before it draws it.
const questionSize = (text: string) =>
  [
    [40, 76],
    [80, 60],
    [140, 48],
    [210, 40],
  ].find(([most]) => text.length <= most)?.[1] ?? 33;

// The renderer fetches each emoji from another company's server and fails without it, so
// the card goes without: the preview's own title still has them.
const EMOJI =
  /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3]/gu;
export const cardText = (text: string) =>
  text.replace(EMOJI, "").replace(/\s+/g, " ").trim();

const fill: CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  width: CARD.width,
  height: CARD.height,
  display: "flex",
};

const Peg = ({ left }: { left: number }) => (
  <div
    style={{
      position: "absolute",
      top: -26,
      left,
      width: 20,
      height: 60,
      background: "#d8a657",
      border: "3px solid #7a5520",
      borderRadius: 4,
    }}
  />
);

function Room({ children }: { children: ReactNode }) {
  return (
    <div style={{ ...fill, background: "#240404" }}>
      <svg width={CARD.width} height={CARD.height} style={fill}>
        <path d="M500 0h200l480 630H20z" fill="#430907" />
      </svg>
      {children}
    </div>
  );
}

function Invite({ lang }: { lang: Lang }) {
  const words = getMessages(lang).darkroom;
  return (
    <Room>
      <div
        style={{
          ...fill,
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {[words.titleTop, words.titleBottom].map((line) => (
          <div
            key={line}
            style={{
              fontFamily: DISPLAY,
              fontSize: 172,
              lineHeight: 0.88,
              color: "#ff4a36",
              textTransform: "uppercase",
            }}
          >
            {line}
          </div>
        ))}
        <div
          style={{
            marginTop: 40,
            fontFamily: HAND,
            fontSize: 56,
            color: "#ffb5a8",
          }}
        >
          {words.cardInvite}
        </div>
      </div>
    </Room>
  );
}

function Answer({
  print,
  photo,
  lang,
}: {
  print: Print;
  photo: string | null;
  lang: Lang;
}) {
  const text = cardText(print.text);
  return (
    <Room>
      <div
        style={{
          position: "absolute",
          top: 44,
          left: 0,
          width: CARD.width,
          height: 4,
          background: "#8c2a1f",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 48,
          left: 300,
          width: 600,
          height: 550,
          display: "flex",
          flexDirection: "column",
          background: "#fff",
          padding: 22,
          transform: "rotate(-1.2deg)",
        }}
      >
        <Peg left={80} />
        <Peg left={500} />
        <div
          style={{
            position: "relative",
            ...PHOTO,
            display: "flex",
            alignItems: "flex-end",
            background: "#222",
          }}
        >
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt=""
              {...PHOTO}
              style={{ position: "absolute", top: 0, left: 0 }}
            />
          ) : null}
          {text ? (
            <div
              style={{
                display: "block",
                maxWidth: 520,
                marginBottom: 20,
                background: "#15181a",
                color: "#fff",
                padding: "16px 20px 8px",
                fontFamily: DISPLAY,
                fontSize: questionSize(text),
                lineHeight: 0.98,
                lineClamp: 9,
                wordBreak: "break-word",
              }}
            >
              {text}
            </div>
          ) : null}
        </div>
        <div
          style={{
            marginTop: 8,
            fontFamily: HAND,
            fontSize: lang === "fr" ? 44 : 52,
            color: "#15181a",
          }}
        >
          {getMessages(lang).darkroom.seo.answer}
        </div>
      </div>
    </Room>
  );
}

/**
 * The card as a PNG. WhatsApp leaves out a picture over 600 KB, and a photo is most of the
 * file, so it is fetched at half the size it is drawn.
 */
export async function drawCard(
  print: Print | null,
  lang: Lang,
  headers?: Record<string, string>,
): Promise<ImageResponse> {
  const photo = print?.photoUrl
    ? await loadArt(printPhoto(print.photoUrl, 278, 220, "jpg"))
    : null;
  return new ImageResponse(
    print ? (
      <Answer print={print} photo={photo} lang={lang} />
    ) : (
      <Invite lang={lang} />
    ),
    { ...CARD, fonts: await loadFonts(), headers },
  );
}

/** The card as an `og.png` answer: kept for good at its own `?v=`, briefly elsewhere. */
export function cardResponse(
  request: Request,
  print: Print | null,
  lang: Lang,
): Promise<Response> {
  const current =
    new URL(request.url).searchParams.get("v") === cardVersion(print);
  return drawCard(print, lang, {
    "Cache-Control": current
      ? "public, max-age=31536000, immutable"
      : "public, max-age=300",
  });
}
