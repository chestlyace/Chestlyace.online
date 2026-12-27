// Lets a script run by Node alone import the app's own modules: `@/…` is the
// repository's root, and a path may leave out `.ts` or `/index.ts`, as in the app.
//   node --import ./scripts/alias.mjs some-script.ts
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const isFile = (url) => existsSync(url) && statSync(url).isFile();

registerHooks({
  resolve(specifier, context, next) {
    const own = specifier.startsWith("@/");
    const beside =
      /^\.\.?\//.test(specifier) &&
      context.parentURL?.startsWith(ROOT.href) &&
      !fileURLToPath(context.parentURL).includes("/node_modules/");
    if (!own && !beside) return next(specifier, context);
    const base = own
      ? new URL(specifier.slice(2), ROOT)
      : new URL(specifier, context.parentURL);
    const found = ["", ".ts", "/index.ts"]
      .map((end) => new URL(base.href + end))
      .find(isFile);
    return next(found?.href ?? specifier, context);
  },
});
