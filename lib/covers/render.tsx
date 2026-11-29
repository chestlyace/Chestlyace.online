import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CSSProperties, ReactNode } from "react";
import { ImageResponse } from "next/og";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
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

const fill: CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  width: CARD_WIDTH,
  height: CARD_HEIGHT,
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
    <img
      src={src}
      width={CARD_WIDTH}
      height={CARD_HEIGHT}
      alt=""
      style={{ ...fill, opacity }}
    />
  );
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

function Field({ data, grain }: { data: CardData; grain: string }) {
  const l = cardLabels(data);
  const pills = cardPills(data);
  return (
    <div
      style={{ ...fill, display: "flex", background: INK, color: LIGHT_TEXT }}
    >
      <Glow
        background={`radial-gradient(60% 90% at 92% 30%, ${BLUE} 0%, rgba(37,99,235,0.55) 35%, rgba(37,99,235,0) 70%), radial-gradient(40% 60% at 70% 105%, rgba(96,165,250,0.7) 0%, rgba(37,99,235,0) 70%)`}
      />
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

function Pills({ data, grain }: { data: CardData; grain: string }) {
  const l = cardLabels(data);
  const pills = cardPills(data);
  const size = titleSize("pills", data.title);
  const spots = pillSpots(size);
  const oneLine = [...data.title].length <= 12;
  return (
    <div
      style={{ ...fill, display: "flex", background: INK, color: LIGHT_TEXT }}
    >
      <Glow
        background={`radial-gradient(45% 70% at 50% 55%, rgba(37,99,235,0.75) 0%, rgba(37,99,235,0.25) 45%, rgba(37,99,235,0) 75%)`}
      />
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
          top: oneLine ? 190 : 135,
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

function Light({ data, grain }: { data: CardData; grain: string }) {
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
      <Glow
        background={`radial-gradient(70% 120% at 100% 50%, ${BLUE} 0%, rgba(37,99,235,0.85) 30%, rgba(37,99,235,0) 68%)`}
      />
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

/** The card as a PNG response. */
export async function renderCard(
  data: CardData,
  init?: { headers?: Record<string, string> },
): Promise<ImageResponse> {
  const { fonts, grain } = await loadAssets();
  const Template = TEMPLATES[data.template];
  return new ImageResponse(<Template data={data} grain={grain} />, {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    fonts,
    headers: init?.headers,
  });
}
