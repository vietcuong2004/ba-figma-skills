/**
 * Build script:
 *  - server:  src/server/index.ts  → dist/server/index.js (Node ESM bundle)
 *  - plugin:  src/plugin/main.ts   → plugin/code.js (IIFE, target es2017 for the Figma sandbox)
 * The package.json version is injected into both bundles as __VERSION__, and
 * the BUILD STAMP — one per build run, identical in both — as __BUILD__.
 *
 * The stamp exists because "I rebuilt and nothing changed" has three causes
 * that look identical from the outside: the server process still holds the
 * dist it loaded at startup, the plugin still holds the bundle Figma launched
 * it with, or the change genuinely did nothing. Two sessions lost hours to
 * that in one day. With a stamp on both halves, figma_status answers it.
 */
import { build, context } from "esbuild";
import { readFileSync, mkdirSync, copyFileSync, cpSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
/** Local time, to the minute: this is read by a person deciding what to reload. */
const stamp = new Date()
  .toLocaleString("sv-SE", { hour12: false })
  .slice(0, 16)
  .replace(" ", "T");
const watch = process.argv.includes("--watch");

const common = {
  bundle: true,
  define: { __VERSION__: JSON.stringify(pkg.version), __BUILD__: JSON.stringify(stamp) },
  logLevel: "info",
  minify: true,
  sourcemap: true,
};

const serverConfig = {
  ...common,
  entryPoints: ["src/server/index.ts"],
  outfile: "dist/server/index.js",
  platform: "node",
  format: "esm",
  target: "node18",
  banner: { js: "#!/usr/bin/env node" },
  // Keep runtime deps external so npm installs them; bundle only our code.
  packages: "external",
};

const pluginConfig = {
  ...common,
  entryPoints: ["src/plugin/main.ts"],
  outfile: "plugin/code.js",
  platform: "browser",
  format: "iife",
  target: "es2017",
};

const webConfig = {
  ...pluginConfig,
  entryPoints: ["src/plugin/web-engine.ts"],
  outfile: "dist/chrome-extension/web-engine.js",
  inject: ["src/plugin/web-api.ts"],
  plugins: [{
    name: "mirror-unpacked-extension",
    setup(build) {
      build.onEnd((result) => {
        if (result.errors.length) return;
        for (const filename of ["web-engine.js", "web-engine.js.map"]) {
          copyFileSync(`dist/chrome-extension/${filename}`, `chrome-extension/${filename}`);
        }
      });
    },
  }],
};
mkdirSync("dist/chrome-extension", { recursive: true });
for (const filename of [
  "manifest.json",
  "background.js",
  "popup.html",
  "popup.css",
  "popup.js",
  "guide-dialog.html",
  "guide-dialog.css",
  "guide-dialog.js",
]) {
  copyFileSync(`chrome-extension/${filename}`, `dist/chrome-extension/${filename}`);
}
cpSync("chrome-extension/icons", "dist/chrome-extension/icons", { recursive: true });

if (watch) {
  const [s, p, w] = await Promise.all([context(serverConfig), context(pluginConfig), context(webConfig)]);
  await Promise.all([s.watch(), p.watch(), w.watch()]);
  console.log("watching…");
} else {
  await Promise.all([build(serverConfig), build(pluginConfig), build(webConfig)]);
}
