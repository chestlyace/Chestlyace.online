import { describe, expect, it } from "vitest";
import { GET } from "./route";

const request = new Request("http://localhost/wrapped");
const params = (lang: string) => ({ params: Promise.resolve({ lang }) });

describe("GET /wrapped", () => {
  it("serves the Wrapped page, kept out of search engines", async () => {
    const response = await GET(request, params("en"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/html; charset=utf-8",
    );
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(await response.text()).toMatch(/^<!doctype html>/i);
  });

  it("has no French address", async () => {
    const response = await GET(request, params("fr"));
    expect(response.status).toBe(404);
  });
});
