import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET on us.chestlyace.me (#195)", () => {
  it("serves the locked page, private and out of search engines", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/html; charset=utf-8",
    );
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).toMatch(/^<!doctype html>/i);
  });
});
