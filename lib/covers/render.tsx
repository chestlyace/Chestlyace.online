import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CSSProperties, ReactNode } from "react";
import { ImageResponse } from "next/og";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  COVER_CARD_HEIGHT,
  COVER_WIDTH,
  artSource,
  cardLabels,
  cardPills,
  titleSize,
  type CardData,
} from "./card";

// Draws the Share card (design.md §13.72, D95) with next/og. The values below are
// the spec's; the colours are fixed, since an image has no theme.

const INK = "#0A0A0A";
const PAPER = "#FFFFFF";
const LIGHT_TEXT = "#F5F5F7";
const DARK_TEXT = "#1D1D1F";
const BLUE = "#2563EB";
const MUTED_DARK = "#A1A1A6";

const DISPLAY = "Bebas Neue";
const MONO = "JetBrains Mono";

type Assets = {
  fonts: NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"];
  grain: string;
};

let assets: Promise<Assets> | undefined;

// The fonts and the grain are read once per server process.
function loadAssets(): Promise<Assets> {
  assets ??= (async () => {
    const root = process.cwd();
    const [display, mono, grain] = await Promise.all([
      readFile(join(root, "assets/og/BebasNeue-Regular.ttf")),
      readFile(join(root, "assets/og/JetBrainsMono-Medium.ttf")),
      readFile(join(root, "public/og/grain.png")),
    ]);
    return {
      fonts: [
        { name: DISPLAY, data: display, weight: 400, style: "normal" },
        { name: MONO, data: mono, weight: 500, style: "normal" },
      ],
      grain: `data:image/png;base64,${grain.toString("base64")}`,
    };
  })();
  return assets;
}

// Fills the card, whatever its height: 630 for a link preview, 675 for a cover.
const fill: CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  width: CARD_WIDTH,
  height: "100%",
};

const label: CSSProperties = {
  fontFamily: MONO,
  fontWeight: 500,
  fontSize: 20,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

function titleStyle(size: number, color: string): CSSProperties {
  return {
    fontFamily: DISPLAY,
    fontSize: size,
    lineHeight: 0.86,
    textTransform: "uppercase",
    color,
    margin: 0,
    display: "block",
    lineClamp: 3,
  };
}

// The code-drawn field: a radial blue glow, in place of the art (§13.72, "No art").
function Glow({ background }: { background: string }) {
  return <div style={{ ...fill, backgroundImage: background }} />;
}

function Grain({ src, opacity }: { src: string; opacity: number }) {
  return (
    // An image inside the card's drawing, not a page: next/image has no place here.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={CARD_WIDTH} alt="" style={{ ...fill, opacity }} />
  );
}

// The artwork layer (§13.72): the art never fills the card at full strength. Each
// template places it, fades it and darkens it so the text over it stays readable,
// worked out for a white point in the art.
function ArtImage({ src, style }: { src: string; style: CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={Number(style.width)}
      height={CARD_HEIGHT}
      style={{ position: "absolute", top: 0, objectFit: "cover", ...style }}
    />
  );
}

function FieldArt({ src }: { src: string }) {
  return (
    <>
      {/* The art starts where the fade below is still opaque, so it shows no edge. */}
      <ArtImage src={src} style={{ left: 420, width: 780, opacity: 0.85 }} />
      <div
        style={{
          ...fill,
          left: 420,
          width: 780,
          background: "rgba(10,10,10,0.55)",
        }}
      />
      <div
        style={{
          ...fill,
          backgroundImage: `linear-gradient(to right, ${INK} 35%, rgba(10,10,10,0) 70%)`,
        }}
      />
    </>
  );
}

// The Pills vignette: an ellipse 70% wide and 90% tall that fades the art to the
// background at its edge. Drawn as an SVG, which the renderer reads exactly (its
// CSS radial gradients with a clear centre come out solid).
const VIGNETTE = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}"><defs><radialGradient id="v" cx="0.5" cy="0.5" r="0.5" gradientTransform="translate(0.15 0.05) scale(0.7 0.9)"><stop offset="0.45" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity="1"/></radialGradient></defs><rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#v)"/></svg>`,
).toString("base64")}`;

function PillsArt({ src }: { src: string }) {
  return (
    <>
      <ArtImage src={src} style={{ left: 0, width: CARD_WIDTH }} />
      <div style={{ ...fill, background: "rgba(10,10,10,0.6)" }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={VIGNETTE}
        alt=""
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        style={fill}
      />
    </>
  );
}

function LightArt({ src }: { src: string }) {
  return (
    <>
      {/* As on Field: the art starts where the white is still opaque. */}
      <ArtImage src={src} style={{ left: 600, width: 600 }} />
      <div
        style={{
          ...fill,
          left: 600,
          width: 600,
          backgroundImage:
            "linear-gradient(to right, rgba(37,99,235,0.85) 0%, rgba(37,99,235,0.85) 100%)",
        }}
      />
      <div
        style={{
          ...fill,
          backgroundImage: `linear-gradient(to right, ${PAPER} 50%, rgba(255,255,255,0) 65%)`,
        }}
      />
    </>
  );
}

const ART_TIMEOUT_MS = 6000;
const ART_MAX_BYTES = 8 * 1024 * 1024;

/**
 * The art as a data address the renderer can draw (PNG or JPEG only), or null when it
 * can't be had: the card then draws the code-drawn field, so it is always drawn.
 */
export async function loadArt(
  source: string,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  if (/^data:image\/(?:png|jpeg);base64,/.test(source)) return source;
  try {
    const response = await fetcher(source, {
      signal: AbortSignal.timeout(ART_TIMEOUT_MS),
    });
    const type = response.headers.get("content-type")?.split(";")[0] ?? "";
    if (!response.ok || !/^image\/(?:png|jpeg)$/.test(type)) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length === 0 || bytes.length > ART_MAX_BYTES) return null;
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

function Pill({
  children,
  style,
}: {
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        display: "flex",
        background: BLUE,
        color: "#FFFFFF",
        borderRadius: 999,
        padding: "10px 18px",
        fontFamily: MONO,
        fontWeight: 500,
        fontSize: 18,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

type TemplateProps = {
  data: CardData;
  grain: string;
  art: string | null;
  /** The card's height: what sits in the middle moves down with it. */
  height: number;
};

function Field({ data, grain, art }: TemplateProps) {
  const l = cardLabels(data);
  const pills = cardPills(data);
  return (
    <div
      style={{ ...fill, display: "flex", background: INK, color: LIGHT_TEXT }}
    >
      {art ? (
        <FieldArt src={art} />
      ) : (
        <Glow
          background={`radial-gradient(60% 90% at 92% 30%, ${BLUE} 0%, rgba(37,99,235,0.55) 35%, rgba(37,99,235,0) 70%), radial-gradient(40% 60% at 70% 105%, rgba(96,165,250,0.7) 0%, rgba(37,99,235,0) 70%)`}
        />
      )}
      <Grain src={grain} opacity={0.5} />
      <div
        style={{
          position: "absolute",
          top: 56,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          paddingBottom: 16,
          borderBottom: `2px solid ${LIGHT_TEXT}`,
          ...label,
        }}
      >
        <div style={{ display: "flex", width: 420 }}>{l.fieldLeft}</div>
        <div style={{ display: "flex" }}>{l.fieldCentre ?? ""}</div>
        <div
          style={{ display: "flex", width: 420, justifyContent: "flex-end" }}
        >
          {l.fieldRight ?? ""}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 140,
          left: 60,
          width: 900,
          display: "flex",
        }}
      >
        <div style={titleStyle(titleSize("field", data.title), LIGHT_TEXT)}>
          {data.title}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 64,
          bottom: 52,
          display: "flex",
          gap: 12,
        }}
      >
        {pills.map((pill) => (
          <Pill key={pill}>{pill}</Pill>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          right: 64,
          bottom: 62,
          display: "flex",
          ...label,
        }}
      >
        {`${l.host} ↗`}
      </div>
    </div>
  );
}

// The fixed spots of the Pills template, filled in order (§13.72).
function pillSpots(size: number): CSSProperties[] {
  return [
    { left: -40, top: -30, transform: "rotate(-4deg)" },
    { right: -72, top: Math.round(size * 0.35), transform: "rotate(3deg)" },
    { left: -56, bottom: Math.round(size * 0.3), transform: "rotate(3deg)" },
    { right: 40, bottom: -36, transform: "rotate(-3deg)" },
  ];
}

function Pills({ data, grain, art, height }: TemplateProps) {
  const l = cardLabels(data);
  const pills = cardPills(data);
  const size = titleSize("pills", data.title);
  const spots = pillSpots(size);
  const oneLine = [...data.title].length <= 12;
  return (
    <div
      style={{ ...fill, display: "flex", background: INK, color: LIGHT_TEXT }}
    >
      {art ? (
        <PillsArt src={art} />
      ) : (
        <Glow
          background={`radial-gradient(45% 70% at 50% 55%, rgba(37,99,235,0.75) 0%, rgba(37,99,235,0.25) 45%, rgba(37,99,235,0) 75%)`}
        />
      )}
      <Grain src={grain} opacity={0.5} />
      <div
        style={{
          position: "absolute",
          top: 52,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", fontFamily: DISPLAY, fontSize: 40 }}>
          {l.name.toUpperCase()}
        </div>
        <div style={{ display: "flex", ...label }}>{l.pillsRight}</div>
      </div>
      <div
        style={{
          position: "absolute",
          top: (oneLine ? 190 : 135) + (height - CARD_HEIGHT) / 2,
          left: 100,
          width: 1000,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div style={{ position: "relative", display: "flex" }}>
          <div
            style={{
              ...titleStyle(size, LIGHT_TEXT),
              textAlign: "center",
            }}
          >
            {data.title}
          </div>
          {pills.map((pill, i) => (
            <Pill
              key={pill}
              style={{
                position: "absolute",
                borderRadius: 12,
                fontSize: 22,
                letterSpacing: 0,
                textTransform: "lowercase",
                ...spots[i],
              }}
            >
              {pill}
            </Pill>
          ))}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 48,
          display: "flex",
          justifyContent: "center",
          color: MUTED_DARK,
          ...label,
        }}
      >
        {l.address}
      </div>
    </div>
  );
}

function Light({ data, grain, art }: TemplateProps) {
  const l = cardLabels(data);
  const pills = cardPills(data);
  const chip: CSSProperties = {
    display: "flex",
    background: BLUE,
    color: "#FFFFFF",
    borderRadius: 999,
    padding: "8px 14px",
    ...label,
  };
  return (
    <div
      style={{ ...fill, display: "flex", background: PAPER, color: DARK_TEXT }}
    >
      {art ? (
        <LightArt src={art} />
      ) : (
        <Glow
          background={`radial-gradient(70% 120% at 100% 50%, ${BLUE} 0%, rgba(37,99,235,0.85) 30%, rgba(37,99,235,0) 68%)`}
        />
      )}
      <Grain src={grain} opacity={0.45} />
      <div
        style={{
          position: "absolute",
          top: 56,
          left: 64,
          width: 420,
          display: "flex",
          paddingBottom: 12,
          borderBottom: `2px solid ${DARK_TEXT}`,
          ...label,
        }}
      >
        {l.lightLeft}
      </div>
      <div
        style={{
          position: "absolute",
          top: 140,
          left: 60,
          width: 700,
          display: "flex",
        }}
      >
        <div style={titleStyle(titleSize("light", data.title), DARK_TEXT)}>
          {data.title}
        </div>
      </div>
      {l.lightBig ? (
        <div
          style={{
            position: "absolute",
            top: 160,
            right: 64,
            width: 360,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            color: "#FFFFFF",
          }}
        >
          <div
            style={{
              fontFamily: DISPLAY,
              fontSize: data.kind === "post" ? 120 : 96,
              lineHeight: 0.9,
              textAlign: "right",
              textTransform: "uppercase",
              lineClamp: 2,
            }}
          >
            {l.lightBig}
          </div>
          {l.lightSmall ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
              }}
            >
              <div
                style={{
                  width: 240,
                  height: 2,
                  background: "#FFFFFF",
                  margin: "18px 0",
                }}
              />
              <div style={chip}>{l.lightSmall}</div>
            </div>
          ) : null}
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          left: 64,
          bottom: 52,
          display: "flex",
          gap: 12,
        }}
      >
        {pills.map((pill) => (
          <div
            key={pill}
            style={{
              display: "flex",
              border: `2px solid ${DARK_TEXT}`,
              borderRadius: 999,
              padding: "8px 16px",
              ...label,
              fontSize: 18,
            }}
          >
            {pill}
          </div>
        ))}
      </div>
      <div style={{ ...chip, position: "absolute", right: 64, bottom: 52 }}>
        {`${l.host} ↗`}
      </div>
    </div>
  );
}

const TEMPLATES = { field: Field, pills: Pills, light: Light } as const;

/** The card as a PNG response, at 1200×630. */
export async function renderCard(
  data: CardData,
  init?: { headers?: Record<string, string> },
): Promise<ImageResponse> {
  return draw(data, { height: CARD_HEIGHT, scale: 1 }, init);
}

/**
 * The card as a post's cover (D106): the same drawing at the cover frame's 16:9, so
 * nothing is cropped, and larger, because a cover is shown wider than a link preview.
 */
export async function renderCover(
  data: CardData,
  init?: { headers?: Record<string, string>; width?: number },
): Promise<ImageResponse> {
  const scale = (init?.width ?? COVER_WIDTH) / CARD_WIDTH;
  return draw(data, { height: COVER_CARD_HEIGHT, scale }, init);
}

async function draw(
  data: CardData,
  { height, scale }: { height: number; scale: number },
  init?: { headers?: Record<string, string> },
): Promise<ImageResponse> {
  const { fonts, grain } = await loadAssets();
  const art = data.art
    ? await loadArt(artSource(data.art, `https://${data.host}`))
    : null;
  const Template = TEMPLATES[data.template];
  return new ImageResponse(
    <div
      style={{
        position: "relative",
        display: "flex",
        width: CARD_WIDTH,
        height,
        ...(scale === 1
          ? {}
          : { transform: `scale(${scale})`, transformOrigin: "top left" }),
      }}
    >
      <Template data={data} grain={grain} art={art} height={height} />
    </div>,
    {
      width: Math.round(CARD_WIDTH * scale),
      height: Math.round(height * scale),
      fonts,
      headers: init?.headers,
    },
  );
}
