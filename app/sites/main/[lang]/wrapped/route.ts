import { readFileSync } from "node:fs";
import path from "node:path";

// /wrapped is the owner's Claude Wrapped 2026 (issue #193): a story page made by
// the claude-wrapped skill, served as it was generated, on its own, with no site
// header or footer. It is English only, and kept out of search engines: it is in
// no sitemap or menu, and every response says noindex.
const FILE = path.join(
  process.cwd(),
  "content",
  "wrapped",
  "claude-wrapped-2026.html",
);

let html: string | undefined;

export async function GET(
  _request: Request,
  context?: { params: Promise<{ lang: string }> },
) {
  const language = (await context?.params)?.lang;
  if (language !== "en") return new Response("Not Found", { status: 404 });
  html ??= readFileSync(FILE, "utf8");
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "public, max-age=300",
    },
  });
}
