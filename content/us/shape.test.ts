import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The page at us.chestlyace.me is committed encrypted (#195): it must carry its
// ciphertext and unlock code, and nothing readable about what it holds.
const html = readFileSync(path.join(__dirname, "index.html"), "utf8");

describe("content/us/index.html", () => {
  it("is a locked page", () => {
    expect(html).toMatch(
      /<script id="blob" type="application\/json">\{"salt":"[^"]+","iv":"[^"]+","data":"[^"]+"\}<\/script>/,
    );
    expect(html).toContain("crypto.subtle");
    expect(html).toContain("<title>🔒</title>");
    expect(html).toContain(
      `content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; font-src data:"`,
    );
  });

  it("shows nothing readable before it is unlocked", () => {
    for (const leak of [
      "<section",
      "og:",
      'name="description"',
      "Chessss",
      "Pre-elite",
    ]) {
      expect(html).not.toContain(leak);
    }
  });
});
