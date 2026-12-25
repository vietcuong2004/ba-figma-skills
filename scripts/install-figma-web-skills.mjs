#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../.claude/skills/", import.meta.url));
const server = fileURLToPath(new URL("../dist/server/index.js", import.meta.url));
const destination = resolve(process.argv[2] ?? join(homedir(), ".codex", "skills"));
if (!existsSync(server)) {
  throw new Error("Run npm run build before installing the skills.");
}

const skills = ["ba-figma-prototype", "ba-figma-activity", "ba-figma-erd", "ba-figma-sequence", "ba-figma-sitemap", "ba-figma-state", "ba-figma-userflow"];
for (const name of skills) {
  const folder = join(destination, name);
  mkdirSync(folder, { recursive: true });
  copyFileSync(join(source, name, "SKILL.md"), join(folder, "SKILL.md"));
}
copyFileSync(join(source, "ba-figma-diagram-rules.md"), join(destination, "ba-figma-diagram-rules.md"));
writeFileSync(
  join(destination, "ba-figma-web-local.md"),
  `Use this server path for the offline BA Figma diagram planner and model docs.\n\n\`${server}\`\n`,
);
console.log(`Installed ${skills.length} BA Figma skills in ${destination}`);
