#!/usr/bin/env node
/**
 * Register ba-figma MCP in Cursor, Codex, Claude Code and Antigravity (user/global scope)
 * using the shell launcher on Unix and the built Node server on Windows.
 *
 *   npm run build
 *   node scripts/install-mcp-global.mjs
 *
 * Re-run after moving the repo or changing the launcher. Restart each editor afterward.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LAUNCHER = join(ROOT, "scripts", "ba-figma-mcp.sh");
const SERVER = join(ROOT, "dist", "server", "index.js");
const SERVER_NAME = "ba-figma";
const COMMAND = process.platform === "win32" ? process.execPath : "/bin/bash";
const ARGS = [process.platform === "win32" ? SERVER : LAUNCHER];

function log(msg) {
  process.stdout.write(`${msg}\n`);
}

function fail(msg) {
  process.stderr.write(`install-mcp-global: ${msg}\n`);
  process.exit(1);
}

if (!existsSync(SERVER)) {
  fail(`missing ${SERVER} — run npm run build first`);
}
if (!existsSync(LAUNCHER)) {
  fail(`missing ${LAUNCHER}`);
}

const cursorPath = join(homedir(), ".cursor", "mcp.json");
const codexPath = join(homedir(), ".codex", "config.toml");
const antigravityPath = join(homedir(), ".gemini", "config", "mcp_config.json");
const claudePath = join(homedir(), ".claude.json");

function mergeCursor() {
  mkdirSync(dirname(cursorPath), { recursive: true });
  let cfg = { mcpServers: {} };
  if (existsSync(cursorPath)) {
    try {
      cfg = JSON.parse(readFileSync(cursorPath, "utf8"));
    } catch {
      fail(`${cursorPath} is not valid JSON — fix manually, then re-run`);
    }
  }
  cfg.mcpServers = cfg.mcpServers ?? {};
  delete cfg.mcpServers["reqwise-figma"];
  cfg.mcpServers[SERVER_NAME] = {
    type: "stdio",
    command: COMMAND,
    args: ARGS,
  };
  if (existsSync(cursorPath)) {
    copyFileSync(cursorPath, `${cursorPath}.bak`);
  }
  writeFileSync(cursorPath, `${JSON.stringify(cfg, null, 2)}\n`);
  log(`✓ Cursor  ${cursorPath}`);
}

function mergeCodex() {
  const block = `[mcp_servers.${SERVER_NAME}]\ncommand = ${JSON.stringify(COMMAND)}\nargs = ${JSON.stringify(ARGS)}\n`;
  let content = "";
  if (existsSync(codexPath)) {
    content = readFileSync(codexPath, "utf8");
    copyFileSync(codexPath, `${codexPath}.bak`);
  }
  // Migrate the old Reqwise registration, including its nested env/tool tables.
  content = content.replace(/^\[mcp_servers\.reqwise-figma(?:\.[^\]]+)?\][^\n]*(?:\n(?!\[)[^\n]*)*\n?/gm, "");
  const re = new RegExp(`\\[mcp_servers\\.${SERVER_NAME}\\][\\s\\S]*?(?=\\n\\[|$)`);
  if (re.test(content)) {
    content = content.replace(re, block.trimEnd());
  } else {
    if (content.length && !content.endsWith("\n")) content += "\n";
    content += `\n${block}`;
  }
  mkdirSync(dirname(codexPath), { recursive: true });
  writeFileSync(codexPath, content);
  log(`✓ Codex   ${codexPath}`);
}

function mergeClaude() {
  const claude = spawnSync("claude", ["--version"], { encoding: "utf8" });
  if (claude.status !== 0) {
    // The IDE extension may be installed even if the CLI is not on PATH.
    mergeJsonServer(claudePath, "Claude Code", { type: "stdio", command: COMMAND, args: ARGS });
    return;
  }
  spawnSync("claude", ["mcp", "remove", "reqwise-figma", "-s", "user"], { stdio: "ignore" });
  spawnSync("claude", ["mcp", "remove", SERVER_NAME, "-s", "user"], { stdio: "ignore" });
  const add = spawnSync("claude", ["mcp", "add", SERVER_NAME, "-s", "user", "--", COMMAND, ...ARGS], {
    encoding: "utf8",
  });
  if (add.status !== 0) {
    log(`! Claude  claude mcp add failed:\n${add.stderr || add.stdout}`);
    const command = [COMMAND, ...ARGS].map((arg) => JSON.stringify(arg)).join(" ");
    log(`  Run manually: claude mcp add ${SERVER_NAME} -s user -- ${command}`);
    return;
  }
  log(`✓ Claude  user scope → ${ARGS[0]}`);
}

function mergeJsonServer(path, label, server) {
  mkdirSync(dirname(path), { recursive: true });
  let cfg = { mcpServers: {} };
  if (existsSync(path)) {
    try {
      cfg = JSON.parse(readFileSync(path, "utf8"));
    } catch {
      fail(`${path} is not valid JSON — fix manually, then re-run`);
    }
    copyFileSync(path, `${path}.bak`);
  }
  cfg.mcpServers ??= {};
  delete cfg.mcpServers["reqwise-figma"];
  cfg.mcpServers[SERVER_NAME] = server;
  writeFileSync(path, `${JSON.stringify(cfg, null, 2)}\n`);
  log(`✓ ${label}  ${path}`);
}

function mergeAntigravity() {
  mergeJsonServer(antigravityPath, "Antigravity", { command: COMMAND, args: ARGS });
}

const clients = new Map([
  ["cursor", mergeCursor], ["codex", mergeCodex],
  ["claude", mergeClaude], ["antigravity", mergeAntigravity],
]);
const argv = process.argv.slice(2);
const selected = argv.length === 0 ? [...clients.keys()] : argv;
if (selected.some(client => !clients.has(client))) fail("Usage: node scripts/install-mcp-global.mjs [cursor] [codex] [claude] [antigravity]");
log(`BA Figma MCP launcher: ${ARGS[0]}\n`);
for (const client of selected) clients.get(client)();
log(`
Done. Restart the configured clients so they reload MCP config.
First editor to connect becomes leader; the rest are followers (see docs/MULTI-AGENT.md).
`);
