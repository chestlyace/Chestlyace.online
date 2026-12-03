import { readFileSync } from "node:fs";
import path from "node:path";

// us.chestlyace.me (#195): one private page on every path. The file is committed
// encrypted and unlocks itself in the browser with a passphrase, so the repo never
// holds anything readable. Never indexed, never cached, never sent on as a referrer.
const FILE = path.join(process.cwd(), "content", "us", "index.html");

let html: string | undefined;

export async function GET() {
  html ??= readFileSync(FILE, "utf8");
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "private, no-store",
    },
  });
}
