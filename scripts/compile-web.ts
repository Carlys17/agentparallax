// Compile the frontend TypeScript to browser-ready JS.
// Usage: npx tsx scripts/compile-web.ts
// Output: web/static/app.js

import { buildSync } from "esbuild";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { mkdirSync } from "fs";

const __dir = dirname(fileURLToPath(import.meta.url));
const root = join(__dir, "..");
const webOut = join(root, "web", "static");

mkdirSync(webOut, { recursive: true });

buildSync({
  entryPoints: [join(root, "web", "app.ts")],
  outfile: join(webOut, "app.js"),
  bundle: true,
  minify: false,
  format: "esm",
  target: "es2022",
  platform: "browser",
  sourcemap: false,
  logLevel: "error",
});

console.log("compiled → web/static/app.js");
