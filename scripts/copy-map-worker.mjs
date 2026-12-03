/**
 * Copies MapLibre's web-worker module into public/vendor with its version in the
 * file name. MapLibre 6 resolves the worker relative to its own module URL, which
 * a bundler can't follow, so the app sets the URL explicitly (setWorkerUrl).
 * Runs before `dev` and `build`; the output is generated and git-ignored.
 */
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const pkgPath = require.resolve("maplibre-gl/package.json");
const { version } = JSON.parse(readFileSync(pkgPath, "utf8"));

const outDir = join(root, "public", "vendor");
const name = `maplibre-gl-worker-${version}.mjs`;
mkdirSync(outDir, { recursive: true });
for (const file of readdirSync(outDir)) {
  if (/^maplibre-gl-worker-.*\.mjs$/.test(file) && file !== name) rmSync(join(outDir, file));
}
copyFileSync(join(dirname(pkgPath), "dist", "maplibre-gl-worker.mjs"), join(outDir, name));
console.log(`[map] worker ready: /vendor/${name}`);
