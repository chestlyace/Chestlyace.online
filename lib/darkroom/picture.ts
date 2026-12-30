import { printPhoto } from "./photo";

// The full-screen status picture (design.md §13.93), drawn on the owner's own phone: an
// invitation, or an answer on its print. The words keep clear of the top and the bottom,
// where WhatsApp puts its own buttons.

export const STATUS = { width: 1080, height: 1920 };
const { width: W, height: H } = STATUS;
const PHOTO = { width: 788, height: 600 };

export type StatusWords = {
  titleTop: string;
  titleBottom: string;
  statusTitle: string;
  statusInvite: string;
};

export type StatusPicture = {
  words: StatusWords;
  /** The page's address as people read it ("darkroom.chestlyace.me"). */
  address: string;
  /** The page's line, for the invitation. */
  line: string;
  /** An answer; without one, the picture is the invitation. */
  answer?: { text: string; answer: string; photoUrl: string | null };
};

export type StatusFonts = { display: string; hand: string; body: string };

type Context = CanvasRenderingContext2D;
type Fitted = { size: number; lines: string[]; height: number };

/** The text's lines at the context's font. A word wider than the box is cut. */
export function wrap(
  measure: (text: string) => number,
  text: string,
  width: number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const whole of paragraph.split(/\s+/).filter(Boolean)) {
      let word = [...whole];
      while (word.length > 1 && measure(word.join("")) > width) {
        let length = word.length - 1;
        while (length > 1 && measure(word.slice(0, length).join("")) > width)
          length--;
        if (line) lines.push(line);
        line = "";
        lines.push(word.slice(0, length).join(""));
        word = word.slice(length);
      }
      const last = word.join("");
      const longer = line ? `${line} ${last}` : last;
      if (line && measure(longer) > width) {
        lines.push(line);
        line = last;
      } else line = longer;
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** The largest size, from `most` to `least`, at which the text fits the box. */
export function fit(
  measureAt: (size: number) => (text: string) => number,
  text: string,
  box: { width: number; height: number },
  { most, least, leading }: { most: number; least: number; leading: number },
): Fitted {
  const words = text.split(/\s+/);
  for (let size = most; size > least; size -= 2) {
    const measure = measureAt(size);
    // Better smaller than a word cut in two.
    if (words.some((word) => measure(word) > box.width)) continue;
    const lines = wrap(measure, text, box.width);
    const height = lines.length * size * leading;
    if (height <= box.height) return { size, lines, height };
  }
  const lines = wrap(measureAt(least), text, box.width);
  return { size: least, lines, height: lines.length * least * leading };
}

/** The name a CSS font variable stands for, once its file is loaded. */
export async function loadStatusFonts(from: Element): Promise<StatusFonts> {
  const style = getComputedStyle(from);
  const family = (name: string, fallback: string) =>
    `${style.getPropertyValue(name).trim() || fallback}, ${fallback}`;
  const fonts = {
    display: family("--font-bebas-neue", "sans-serif"),
    hand: family("--font-caveat-brush", "cursive"),
    body: family("--font-figtree", "sans-serif"),
  };
  await Promise.all(
    [
      `400 40px ${fonts.display}`,
      `400 40px ${fonts.hand}`,
      `600 40px ${fonts.body}`,
    ].map((font) => document.fonts.load(font, "Aéœ’").catch(() => [])),
  );
  return fonts;
}

const photos = new Map<string, Promise<HTMLImageElement | null>>();

/** The answer's photo, readable by the canvas, or null when it can't be loaded. */
export function loadStatusPhoto(url: string): Promise<HTMLImageElement | null> {
  const known = photos.get(url);
  if (known) return known;
  const loading = new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => {
      photos.delete(url); // so that the next try asks again
      resolve(null);
    };
    image.src = printPhoto(url, PHOTO.width, PHOTO.height, "jpg");
  });
  photos.set(url, loading);
  return loading;
}

export function drawStatus(
  c: Context,
  picture: StatusPicture,
  fonts: StatusFonts,
  photo: CanvasImageSource | null,
) {
  const display = (size: number) => `400 ${size}px ${fonts.display}`;
  const hand = (size: number) => `400 ${size}px ${fonts.hand}`;
  const body = (size: number) => `600 ${size}px ${fonts.body}`;

  const measureAt = (font: (size: number) => string) => (size: number) => {
    c.font = font(size);
    return (text: string) => c.measureText(text).width;
  };
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    line?: [colour: string, width: number],
  ) => {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
    if (!line) return;
    [c.strokeStyle, c.lineWidth] = line;
    c.strokeRect(x, y, w, h);
  };
  const write = (
    text: Fitted,
    font: (size: number) => string,
    x: number,
    y: number,
    leading: number,
    align: CanvasTextAlign = "left",
  ) => {
    c.font = font(text.size);
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    text.lines.forEach((line, i) =>
      c.fillText(line, x, y + text.size * (leading * i + 0.78)),
    );
  };
  const peg = (x: number) => {
    rect(x, -34, 30, 92, "#d8a657", ["#7a5520", 5]);
    rect(x, 0, 30, 6, "#7a5520");
  };
  const shape = (points: [number, number][], fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.fill();
  };

  // The room and its lamp.
  rect(0, 0, W, H, "#240404");
  shape(
    [
      [440, 60],
      [640, 60],
      [1260, H],
      [-180, H],
    ],
    "#430907",
  );
  shape(
    [
      [400, 92],
      [455, 0],
      [625, 0],
      [680, 92],
    ],
    "#8c2a1f",
  );
  rect(420, 92, 240, 22, "#ff4a36");

  if (picture.answer) {
    const { text, answer } = picture.answer;
    c.strokeStyle = "#8c2a1f";
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(-20, 268);
    c.quadraticCurveTo(540, 322, 1100, 268);
    c.stroke();

    c.save();
    c.translate(540, 300);
    c.rotate(-0.026);
    const reply = fit(
      measureAt(hand),
      answer,
      { width: 756, height: 350 },
      { most: 120, least: 40, leading: 1.06 },
    );
    const room = Math.max(230, reply.height);
    const height = PHOTO.height + room + 110;
    rect(-418, 14, 836, height, "#0f0101");
    rect(-430, 0, 860, height, "#fff");
    rect(-394, 36, PHOTO.width, PHOTO.height, "#222");
    if (photo) c.drawImage(photo, -394, 36, PHOTO.width, PHOTO.height);

    const question = fit(
      measureAt(display),
      text,
      { width: 660, height: 400 },
      { most: 104, least: 40, leading: 0.98 },
    );
    const measure = measureAt(display)(question.size);
    const stripWidth = Math.max(...question.lines.map(measure)) + 56;
    const stripHeight = question.height + 44;
    const stripTop = 36 + PHOTO.height - stripHeight - 34;
    rect(-394, stripTop, stripWidth, stripHeight, "#15181a");
    c.fillStyle = "#fff";
    write(question, display, -366, stripTop + 26, 0.98);

    c.fillStyle = "#15181a";
    write(
      reply,
      hand,
      -386,
      PHOTO.height + 62 + (room - reply.height) / 2,
      1.06,
    );
    peg(-300);
    peg(268);
    c.restore();

    const invite = fit(
      measureAt(display),
      picture.words.statusTitle,
      { width: 940, height: 100 },
      { most: 92, least: 48, leading: 1 },
    );
    c.fillStyle = "#ff4a36";
    write(invite, display, 540, 1530 - invite.size * 0.78, 1, "center");
  } else {
    const { titleTop, titleBottom, statusInvite } = picture.words;
    const title = fit(
      measureAt(display),
      `${titleTop}\n${titleBottom}`,
      { width: 900, height: 620 },
      { most: 330, least: 120, leading: 0.84 },
    );
    c.fillStyle = "#ff4a36";
    write(title, display, 540, 240, 0.84, "center");

    const top = 270 + title.height;
    c.save();
    c.translate(540, top);
    rect(-440, 0, 880, 1390 - top, "#7d160d", ["#a3231a", 18]);
    rect(-394, 46, 788, 1298 - top, "#4c0b07");
    c.rotate(-0.02);
    const sheet = 1200 - top;
    rect(-340, 92, 680, sheet, "#ff9685");
    const line = fit(
      measureAt(hand),
      picture.line,
      { width: 600, height: sheet - 80 },
      { most: 120, least: 40, leading: 1.1 },
    );
    c.fillStyle = "#330303";
    write(line, hand, 0, 92 + (sheet - line.height) / 2, 1.1, "center");
    c.restore();

    const invite = fit(
      measureAt(body),
      statusInvite,
      { width: 940, height: 60 },
      { most: 44, least: 30, leading: 1.2 },
    );
    c.fillStyle = "#ffb5a8";
    write(invite, body, 540, 1500 - invite.size * 0.78, 1.2, "center");
  }

  c.fillStyle = "#fff";
  c.font = body(54);
  c.textAlign = "center";
  c.fillText(picture.address, 540, 1606);
}
