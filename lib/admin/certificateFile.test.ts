import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { coverByKey } from "@/components/admin/community/CoverDialog";
import { coveredFile, drawCertificate, drawnSize } from "./certificateFile";
import { uploadFile } from "./upload";

// What leaves the browser is a new file with the covers in its pixels, and nothing
// leaves before (docs/content-schema.md §5a). A canvas that keeps its pixels, one
// character each: "#" is print on the certificate, "." its paper, "c" a cover.

class FakeCanvas {
  pixels: string[][] = [];
  #width = 0;
  #height = 0;
  get width() {
    return this.#width;
  }
  set width(value: number) {
    this.#width = value;
    this.#clear();
  }
  get height() {
    return this.#height;
  }
  set height(value: number) {
    this.#height = value;
    this.#clear();
  }
  #clear() {
    this.pixels = Array.from({ length: this.#height }, () =>
      Array<string>(this.#width).fill(" "),
    );
  }
  context = {
    fillStyle: "",
    fillRect: (x: number, y: number, width: number, height: number) => {
      for (let row = y; row < y + height; row++)
        for (let at = x; at < x + width; at++)
          if (this.pixels[row]?.[at] !== undefined)
            this.pixels[row][at] =
              this.context.fillStyle === "#ffffff" ? "." : "c";
    },
    // The picture is print all over.
    drawImage: () => {
      this.pixels = this.pixels.map((row) => row.map(() => "#"));
    },
  };
  getContext = () => this.context;
  toBlob = (done: (blob: Blob) => void, type: string) =>
    done(
      new Blob([this.pixels.map((row) => row.join("")).join("\n")], { type }),
    );
}

const sent = vi.hoisted(() => ({
  asked: [] as string[],
  files: [] as File[],
}));
const pdfjs = vi.hoisted(() => ({ GlobalWorkerOptions: { workerSrc: "" } }));
const opened = vi.hoisted(() => [] as number[]);
vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  ...pdfjs,
  getDocument: () => ({
    promise: Promise.resolve({
      getPage: async (page: number) => {
        opened.push(page);
        return {
          getViewport: ({ scale }: { scale: number }) => ({
            width: 842 * scale,
            height: 595 * scale,
          }),
          render: ({ canvas }: { canvas: FakeCanvas }) => {
            canvas.context.drawImage();
            return { promise: Promise.resolve() };
          },
        };
      },
    }),
    destroy: async () => undefined,
  }),
}));

beforeEach(() => {
  sent.asked.length = sent.files.length = opened.length = 0;
  vi.stubGlobal("document", { createElement: () => new FakeCanvas() });
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      naturalWidth = 20;
      naturalHeight = 10;
      decode = async () => undefined;
    },
  );
  vi.stubGlobal("fetch", async (address: string) => {
    sent.asked.push(address);
    return Response.json({
      upload: {
        uploadUrl: "https://api.example/upload",
        apiKey: "k",
        timestamp: 1,
        signature: "s",
        folder: "f",
        allowedFormats: "jpg",
      },
    });
  });
  vi.stubGlobal(
    "XMLHttpRequest",
    class {
      status = 200;
      upload = {};
      responseText = JSON.stringify({
        secure_url: "https://res.cloudinary.com/x/image/upload/v1/new.jpg",
        bytes: 1,
        width: 20,
        height: 10,
      });
      onload = () => undefined;
      open = (_: string, address: string) => sent.asked.push(address);
      send = (form: FormData) => {
        sent.files.push(form.get("file") as File);
        this.onload();
      };
    },
  );
});

describe("a certificate's file", () => {
  it.each([
    ["a photo", new File(["PLANTED original"], "paper.png")],
    ["a PDF", new File(["PLANTED original"], "PLANTED-name.pdf")],
  ])(
    "%s is uploaded only as a new picture, covers in its pixels",
    async (_, file) => {
      const canvas = await drawCertificate(file);
      const covered = [
        { x: 0.1, y: 0.2, width: 0.25, height: 0.3 },
        { x: 0.8, y: 0.85, width: 0.2, height: 0.15 },
      ];
      const made = await coveredFile(canvas, covered);
      // Opened and covered, and still nothing has been asked for or sent.
      expect(sent).toEqual({ asked: [], files: [] });

      await uploadFile(made, "community", () => undefined);
      expect(sent.files).toHaveLength(1);
      const [out] = sent.files;
      expect(out.name).toBe("certificate.jpg");
      expect(out.type).toBe("image/jpeg");
      const rows = (await out.text()).split("\n");
      expect(rows.join("")).not.toContain("PLANTED");
      const { width, height } = canvas;
      expect([rows[0].length, rows.length]).toEqual([width, height]);
      for (const cover of covered)
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++)
            if (
              // Any pixel the cover touches.
              x + 1 > cover.x * width &&
              x < (cover.x + cover.width) * width &&
              y + 1 > cover.y * height &&
              y < (cover.y + cover.height) * height &&
              rows[y][x] !== "c"
            )
              throw new Error(`Not covered at ${x}, ${y}`);
      expect(rows[0][0]).toBe("#");
    },
  );

  it("is a PDF's first page, 2000px on its long side", async () => {
    const canvas = await drawCertificate(new File(["x"], "paper.pdf"));
    expect(opened).toEqual([1]);
    expect([canvas.width, canvas.height]).toEqual([2000, 1413]);
    // The worker is a file of this site, not of a CDN.
    expect(pdfjs.GlobalWorkerOptions.workerSrc).toMatch(/pdf\.worker/);
    expect(pdfjs.GlobalWorkerOptions.workerSrc).not.toMatch(/^https?:/);
  });

  it("is made smaller, never larger, when it is a picture", () => {
    expect(drawnSize({ width: 4000, height: 3000 })).toMatchObject({
      width: 2000,
      height: 1500,
    });
    expect(drawnSize({ width: 900, height: 1200 })).toMatchObject({
      width: 900,
      height: 1200,
    });
  });

  it("is read by code that never evaluates what a PDF holds", () => {
    const { resolve } = createRequire(import.meta.url);
    for (const file of ["pdf.mjs", "pdf.worker.min.mjs"])
      expect(
        readFileSync(resolve(`pdfjs-dist/legacy/build/${file}`), "utf8"),
      ).not.toMatch(/new Function\(|\beval\(/);
  });
});

describe("a cover with the keyboard", () => {
  const cover = { x: 0.4, y: 0.4, width: 0.2, height: 0.1 };

  it("moves with the arrows and is resized with Shift, inside the picture", () => {
    expect(coverByKey(cover, "ArrowLeft", false)).toMatchObject({ x: 0.39 });
    expect(coverByKey(cover, "ArrowDown", true)).toMatchObject({
      y: 0.4,
      height: 0.11,
    });
    const right = { ...cover, x: 0.8 };
    expect(coverByKey(right, "ArrowRight", false)).toMatchObject({ x: 0.8 });
    expect(coverByKey(right, "ArrowRight", true)).toMatchObject({ width: 0.2 });
    expect(coverByKey(cover, "Enter", false)).toBeNull();
  });
});
