#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../.claude/skills/", import.meta.url));
const server = fileURLToPath(new URL("../dist/server/index.js", import.meta.url));
const usage = "Usage: node scripts/install-figma-web-skills.mjs [--client codex|claude|antigravity] [skills-directory]";
const [first, second, third, extra] = process.argv.slice(2);
if (first === "--help" && second === undefined) {
  console.log(usage);
  process.exit(0);
}

const selectClient = first === "--client";
const client = selectClient ? second : "codex";
const customDirectory = selectClient ? third : first;
const directories = new Map([
  ["codex", [".codex", "skills"]],
  ["claude", [".claude", "skills"]],
  ["antigravity", [".gemini", "config", "skills"]],
]);
const directory = directories.get(client);
if (!directory || customDirectory?.startsWith("-") || (selectClient ? extra !== undefined : second !== undefined)) {
  throw new Error(usage);
}
const destination = resolve(customDirectory ?? join(homedir(), ...directory));
if (!existsSync(server)) {
  throw new Error("Run npm run build before installing the skills.");
}

const skills = ["ba-figma-prototype", "ba-figma-activity", "ba-figma-erd", "ba-figma-sequence", "ba-figma-sitemap", "ba-figma-state", "ba-figma-userflow"];
for (const name of skills) {
  const folder = join(destination, name);
  mkdirSync(folder, { recursive: true });
  const manifest = readFileSync(join(source, name, "SKILL.md"), "utf8");
  // Antigravity needs only the portable metadata. Claude Code still uses its tool and command fields.
  const installed = client === "antigravity"
    ? manifest.replace(/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n)/, (frontmatter) =>
        frontmatter.replace(/^(?:allowed-tools|user-invocable|argument-hint):[^\r\n]*\r?\n/gm, ""),
      )
    : manifest;
  writeFileSync(join(folder, "SKILL.md"), installed);
}
writeFileSync(join(destination, "ba-figma-diagram-rules.md"), readFileSync(join(source, "ba-figma-diagram-rules.md")));
writeFileSync(
  join(destination, "ba-figma-web-local.md"),
  `Use this server path for the offline BA Figma diagram planner and model docs.\n\n\`${server}\`\n`,
);
console.log(`Installed ${skills.length} BA Figma skills in ${destination}`);
