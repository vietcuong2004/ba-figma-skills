# Installation reference

> **Setting up for the first time? Use [`SETUP.md`](./SETUP.md)** — it covers the whole flow, including the AI-driven install.
>
> This page is the deeper reference: environment variables, port behaviour, leader/follower details, and the full troubleshooting table.

## Figma web (Chrome)

Use Figma's remote MCP at `https://mcp.figma.com/mcp` when editing designs in the browser. From the root of this checkout, run `npm ci` to build the local diagram planner. Then install the BA Figma skills for your client.

| Client | Install command | Default skill directory |
| --- | --- | --- |
| Codex | `node scripts/install-figma-web-skills.mjs` | `~/.codex/skills` |
| Claude Code | `node scripts/install-figma-web-skills.mjs --client claude` | `~/.claude/skills` |
| Google Antigravity | `node scripts/install-figma-web-skills.mjs --client antigravity` | `~/.gemini/config/skills` |

To install into a different directory, pass its path after the client. For example, `node scripts/install-figma-web-skills.mjs --client antigravity "/path/to/project/.agents/skills"` installs into an Antigravity workspace. Claude Code reads `<project>/.claude/skills`. See the [Antigravity skill locations](https://antigravity.google/docs/skills/) and [Claude Code skill locations](https://code.claude.com/docs/en/skills).

### Connect Figma in each client

- **Codex.** Open **Plugins**, install Figma and choose **Allow access**. For CLI registration, use `codex mcp add figma --url https://mcp.figma.com/mcp`.
- **Claude Code.** Run `claude plugin install figma@claude-plugins-official`. Open `/plugin`, select the installed Figma server and authorize it. For manual registration, use `claude mcp add --scope user --transport http figma https://mcp.figma.com/mcp` and authenticate through `/mcp`. This repo's `.mcp.json` also declares the remote endpoint at project scope. Enable one Figma connection per session. [Figma setup for Claude Code](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/#claude-code)
- **Google Antigravity.** Install **Figma** from Marketplace, or run `agy plugin install figma@antigravity-plugins-partners`. In the CLI, open `/plugin`, expand **Figma** under **Installed** and select **Sign in**. In the app, use **Authenticate** in the installed MCP servers list. In the IDE, open the agent panel's **MCP Servers** menu to manage the connection. Select the official plugin's remote tools for Figma Web if a local Figma server is also configured. [Antigravity Marketplace](https://antigravity.google/docs/marketplace/) · [MCP authentication](https://antigravity.google/docs/mcp/#authenticate-a-server)

The official Figma integrations supply `figma-use` and `figma-generate-design`. For a manually registered endpoint, install them separately using [Figma's skill installation guide](https://help.figma.com/hc/en-us/articles/39166810751895-Figma-skills-for-MCP). Start a new session after setup so the client reloads the tools and skills.

Open the design in Chrome, copy its URL (or **Copy link to selection**) and include it in the request. Invoke `$ba-figma-prototype` in Codex or `/ba-figma-prototype` in Claude Code and Antigravity. Verify with `whoami`, a read of the intended file and the availability of `use_figma` in that client. Canvas edits require a supported Figma plan and edit access. [Figma's write-to-canvas documentation](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/)

The BA Figma diagram model checks and layout run locally without starting the desktop bridge. For example, save a BA Figma diagram spec including its `type` to `diagram.json`:

```sh
node dist/server/index.js --docs activity cheat
node dist/server/index.js --plan-diagram diagram.json
```

The planner returns `warnings`, `stats` and `layout`. The skill uses that layout to create editable layers via Figma's remote tools. BA Figma's live edge routing, stored-model patches and automatic canvas audit belong to its desktop plugin workflow.

## Figma Desktop prerequisites

- **Node.js ≥ 18** (the server uses native `fetch`, `vm`, and ES modules; `package.json` sets `"engines": { "node": ">=18" }`).
- **Figma Desktop** — required to import and run the local BA Figma development plugin. Its panel connects to the bridge over a loopback WebSocket.
- An MCP-capable client: Claude Code, Cursor, Claude Desktop, or any client that speaks stdio MCP.

## Build from source

Unzip the distributed package, then inside that folder:

```bash
npm install
npm run build
```

`npm run build` runs `scripts/build.mjs` (esbuild), which produces two artifacts:

- `dist/server/**` — the MCP server, run with `node dist/server/index.js`.
- `plugin/code.js` — the Figma plugin's main-thread bundle (target `es2017`, IIFE), built alongside the existing `plugin/manifest.json` and `plugin/ui.html`.

Useful scripts:

| Script | Purpose |
|---|---|
| `npm run build` | One-off build (server + plugin) |
| `npm run build:watch` | Rebuild on change |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Run the vitest suite (executor sandbox, validator, bridge, leader/follower, safe-defaults) |
| `npm start` | Run the built server directly (`node dist/server/index.js`) |

The server is also exposed as a bin: `ba-figma-mcp` → `dist/server/index.js` (see `package.json`). If you `npm link` or install globally, you can invoke it by name instead of a full path.

## Registering the MCP server

The server speaks MCP over **stdio**. Prefer the launcher script — it resolves `node` when the client's PATH is stripped, normalises `TMPDIR` so leader/follower discovery works across Cursor + Claude Code + Codex, and cleans orphan leaders:

```
/absolute/path/to/ba-figma-mcp/scripts/ba-figma-mcp.sh
```

(`scripts/cursor-agent-mcp.sh` is a deprecated alias to the same script.)

### Claude Code

```bash
claude mcp add ba-figma -s user -- /absolute/path/to/ba-figma-mcp/scripts/ba-figma-mcp.sh
```

`-s user` registers it for **all** your projects. Without it the scope defaults to `local` — the server then only resolves in the directory you ran the command from, which is almost never what you want here, since you install from the package folder but use it from your own projects.

Verify it registered, and at which scope:

```bash
claude mcp list
claude mcp get ba-figma      # Scope: "User config (available in all your projects)"
```

### Cursor

Add to `~/.cursor/mcp.json` (global — recommended) or `.cursor/mcp.json` (that project only):

```json
{
  "mcpServers": {
    "ba-figma": {
      "type": "stdio",
      "command": "/absolute/path/to/ba-figma-mcp/scripts/ba-figma-mcp.sh",
      "args": []
    }
  }
}
```

### Codex

In `~/.codex/config.toml`:

```toml
[mcp_servers.ba-figma]
command = "/absolute/path/to/ba-figma-mcp/scripts/ba-figma-mcp.sh"
args = []
```

### Claude Desktop

Add to `claude_desktop_config.json` (macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "ba-figma": {
      "type": "stdio",
      "command": "/absolute/path/to/ba-figma-mcp/scripts/ba-figma-mcp.sh",
      "args": []
    }
  }
}
```

Restart the client after editing its config so it picks up the new server.

### Sync every editor at once

After `npm run build`, from the package folder:

```bash
npm run install:mcp
```

This registers `ba-figma` in Cursor, Codex, and Claude Code. On macOS and Linux it runs `scripts/ba-figma-mcp.sh` through Bash. On Windows it runs `dist/server/index.js` through Node. See [`MULTI-AGENT.md`](./MULTI-AGENT.md) for running several clients together.

### Running via npx (once published)

If the package is published to npm:

```json
{
  "mcpServers": {
    "ba-figma": {
      "command": "npx",
      "args": ["-y", "ba-figma-mcp"]
    }
  }
}
```

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `FIGMA_MCP_PORT` | `38470` | Start port for the bridge. The server still walks up to 9 ports from here when the chosen one is busy, and still becomes a follower if a healthy leader already owns one. |

`FIGMA_MCP_PORT` must be an integer in `1024`–`65535`; anything else (a typo, a privileged port) aborts startup with an explicit error rather than silently reverting to the default.

**Keep it inside `38470`–`38479`.** The Figma plugin scans only that window, and `plugin/manifest.json` allowlists only those hosts in its CSP, so a server bound outside the range is unreachable from the plugin no matter what. The server warns on stderr if you do it anyway:

```json
{
  "mcpServers": {
    "ba-figma": {
      "command": "npx",
      "args": ["-y", "ba-figma-mcp"],
      "env": { "FIGMA_MCP_PORT": "38475" }
    }
  }
}
```

## Importing the plugin into Figma Desktop

1. Open Figma Desktop.
2. Menu → **Plugins → Development → Import plugin from manifest…**
3. Select `plugin/manifest.json` from the unzipped folder (it sits alongside `plugin/code.js` and `plugin/ui.html`).
4. Open any file, then **Plugins → Development → BA Figma MCP** to launch it.
5. **Keep the plugin window open.** The plugin's `ui.html` holds the WebSocket connection to the server; closing the plugin window drops the connection (the server will report `pluginConnected: false` and the heartbeat will go stale).

The plugin only ever talks to `localhost` — its `manifest.json` allowlists `http(s)://localhost:38470` through `38479` (the default port plus the 9-port fallback range) for both HTTP and WS. It does not phone home anywhere else, except the on-demand, cached icon fetches described in `docs/TOOLS.md` (icon SVGs come from a public CDN, not the Figma bridge).

## Connection walkthrough

Once the server is registered and the plugin is running, ask your agent to call `figma_status`. Read the `hints` array — it is an ordered list of the most actionable next step first. Typical progressions:

1. **Server just started, plugin not opened yet:**
   ```json
   { "pluginConnected": false, "hints": ["No Figma plugin connected. Open Figma Desktop → Plugins → Development → BA Figma MCP and keep the plugin window open."] }
   ```
   → Open the plugin as described above.

2. **Plugin connected, everything fine:**
   ```json
   { "pluginConnected": true, "mode": "leader", "hints": ["All systems nominal. Draw with figma_write; verify with figma_read layout_audit."] }
   ```
   → Proceed.

3. **Second IDE window / second server process:**
   ```json
   { "mode": "follower", "hints": ["This process is a FOLLOWER; operations forward to the leader over /rpc. This is normal with multiple IDE windows."] }
   ```
   → Normal. Both processes work identically from the tool caller's perspective; only one owns the actual plugin WebSocket.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `figma_status` shows `bridgeAuth: "missing"` | `leader-<port>.json` (in `$TMPDIR/ba-figma-mcp/`) was not written or is unreadable | Restart the MCP server process. If the problem persists, check filesystem permissions on `$TMPDIR`. |
| Port conflict / server won't bind `38470` | Another process (or a previous crashed server) holds the port | The server automatically tries `38471`–`38479` and becomes a **follower** if a healthy leader already owns one of those ports; if none respond, restart or free the port manually. `figma_status.port` tells you which port is actually in use. To pin a specific start port, set `FIGMA_MCP_PORT` (see below). |
| Server binds a custom `FIGMA_MCP_PORT` but the plugin never connects | The port is outside `38470`–`38479` | The plugin scans only that window, and its `manifest.json` CSP allowlists only those hosts — a port outside it can never be reached. The server warns about this on stderr at startup. Use a port inside the range. |
| `pluginConnected: false` after opening the plugin | Plugin window was closed, or never finished its handshake | Reopen **Plugins → Development → BA Figma MCP** and keep the window open (it can be minimized but not closed). |
| `hints` mentions "No heartbeat for Ns" | The Figma window is minimized/backgrounded, or the machine went to sleep, and the ping/pong cadence (10 s) lapsed past the 30 s dead threshold | Bring Figma to the foreground; the plugin reconnects with backoff (0.5 s → 8 s cap) automatically. |
| `hints` mentions a plugin/server version mismatch | You updated the server (new `PROTOCOL_VERSION`) but the Figma plugin still has the old bundle | Re-import the plugin: **Plugins → Development → Import plugin from manifest…** again, pointing at the freshly built `plugin/manifest.json`, or use **Plugins → Development → BA Figma MCP → Update** if Figma offers it. |
| Multiple IDE windows, unsure which owns the plugin | Only the **leader** holds the actual plugin WebSocket; followers forward via `/rpc` | Check `figma_status.mode`. Both leader and follower expose the same tools; you don't need to target the leader specifically. See [`MULTI-AGENT.md`](./MULTI-AGENT.md). |
| MCP shows **0 tools** / "not connected" with another editor already running | Config still uses `node dist/…`, or `TMPDIR` discovery mismatch between clients | `npm run install:mcp` · restart **all** editors · `pkill -f ba-figma-mcp/dist/server` if needed |
| `figma_write` throws `NOT_CONNECTED` | No plugin connected, or the bridge died mid-session | Call `figma_status` first; reopen the plugin if `pluginConnected` is `false`. |
| `pluginConnected: null` with `"statusSource": "unknown"` | This process is a **follower** and could not query the leader for status (leader busy, restarting, or dead) | Nothing to do with the plugin — do **not** reopen or reinstall it. Just retry; the follower's health monitor takes over leadership if the leader is truly dead. |

For the full error code table (what each `code` means and how to react), see [`TOOLS.md`](./TOOLS.md#error-codes).
