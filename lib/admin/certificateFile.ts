// The certificate's picture, made in the browser (design.md §14.31, content-schema.md §5a):
// a picture or the first page of a PDF is drawn on a canvas, the covers are painted into
// its pixels, and only then is there a file to upload. Nothing here sends anything.

/** A share of the picture, 0 to 1. */
export type Cover = { x: number; y: number; width: number; height: number };

/** The long side, at most. */
const LONGEST = 2000;
const PAPER = "#ffffff";
export const COVER_COLOUR = "#d9d9dd";
const QUALITY = 0.92;

const isPdf = (file: File) =>
  file.type === "application/pdf" || /\.pdf$/i.test(file.name);

/** The size to draw at: never larger than the picture is, unless it has no pixels. */
export function drawnSize(
  { width, height }: { width: number; height: number },
  grow = false,
) {
  const fit = LONGEST / Math.max(width, height);
  const scale = grow ? fit : Math.min(1, fit);
  return {
    scale,
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** A white canvas: a PNG or a PDF may have no background of its own. */
function whiteCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, width, height);
  return { canvas, context };
}

async function drawPicture(file: File) {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const { width, height } = drawnSize({
      width: image.naturalWidth,
      height: image.naturalHeight,
    });
    const { canvas, context } = whiteCanvas(width, height);
    context.drawImage(image, 0, 0, width, height);
    return canvas;
  } finally {
    URL.revokeObjectURL(address);
  }
}

// pdf.js comes only when a PDF is chosen, and its worker from this site. The version in
// use has no code that evaluates what a PDF holds: its `isEvalSupported` switch is gone.
async function drawPdf(file: File) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  });
  try {
    const page = await (await task.promise).getPage(1);
    const { scale, width, height } = drawnSize(
      page.getViewport({ scale: 1 }),
      true,
    );
    const { canvas } = whiteCanvas(width, height);
    await page.render({ canvas, viewport: page.getViewport({ scale }) })
      .promise;
    return canvas;
  } finally {
    await task.destroy();
  }
}

/** The file on a canvas; it throws when the browser can't open it. */
export const drawCertificate = (file: File): Promise<HTMLCanvasElement> =>
  isPdf(file) ? drawPdf(file) : drawPicture(file);

/** Paints the covers into the canvas and gives back what may leave the browser. */
export async function coveredFile(
  canvas: HTMLCanvasElement,
  covers: readonly Cover[],
): Promise<File> {
  const context = canvas.getContext("2d")!;
  context.fillStyle = COVER_COLOUR;
  for (const { x, y, width, height } of covers) {
    // Whole pixels, outwards: none on an edge is left half covered.
    const left = Math.floor(x * canvas.width);
    const top = Math.floor(y * canvas.height);
    context.fillRect(
      left,
      top,
      Math.ceil((x + width) * canvas.width) - left,
      Math.ceil((y + height) * canvas.height) - top,
    );
  }
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/jpeg", QUALITY),
  );
  if (!blob) throw new Error("The browser could not make the picture.");
  return new File([blob], "certificate.jpg", { type: "image/jpeg" });
}
