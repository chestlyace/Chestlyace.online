import { expect, it } from "vitest";
import { GET } from "./route";

it("disallows everything on us.chestlyace.me (#195)", async () => {
  const response = GET();
  expect(await response.text()).toBe("User-agent: *\nDisallow: /\n");
});
