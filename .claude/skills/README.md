# Skills for BA Figma MCP

Use [ba-figma-prototype](ba-figma-prototype/SKILL.md) to create or edit Figma screens,
mockups, and clickable prototypes. The six diagram skills turn source material into a model,
check it for gaps, and use it to draw and verify the diagram.

The tools already refuse to invent content and already proof-read the model you hand them.
What they cannot do is decide *which* diagram answers the question in front of you, interview
for the parts the spec never wrote down, or insist that somebody act on the findings. That is
what these are for.

| Skill | The open question it settles |
|---|---|
| `/ba-figma-userflow` | What does the user see next? |
| `/ba-figma-activity` | Who does each step, and what gets handed over? |
| `/ba-figma-sequence` | What is sent between systems, in what order? |
| `/ba-figma-state` | What can this one record be, and what moves it? |
| `/ba-figma-erd` | What do we store, and how do the pieces refer to each other? |
| `/ba-figma-sitemap` | What pages exist, and how are they nested? |

`ba-figma-diagram-rules.md` holds what the six diagram skills share — the connection gate, the four levels of
"correct", the findings loop, frame placement, verification, redrawing. Each `SKILL.md`
references it and carries only what is genuinely its own.

## Install

Run `npm ci` from the repository root to build the local diagram planner, then select the client in the installer.

```sh
# Codex
node scripts/install-figma-web-skills.mjs

# Claude Code
node scripts/install-figma-web-skills.mjs --client claude

# Google Antigravity
node scripts/install-figma-web-skills.mjs --client antigravity
```

The installer places `ba-figma-diagram-rules.md` and `ba-figma-web-local.md` next to the seven skill folders. The latter points to the built planner so the skills can run it from another project. For a workspace install, pass `<project>/.claude/skills` or `<project>/.agents/skills` after the client flag.

Use the [Figma web setup](../../docs/INSTALL.md#figma-web-chrome) to install and authorize the official Figma integration in your client. To use the BA Figma Desktop plugin, register its local server as `ba-figma`.

## Standalone, with a workspace bonus

Nothing here requires a particular folder layout. Give a skill a pasted spec, a tagged file, a
meeting note, or nothing at all and it will interview you. If the workspace happens to hold
BA documents — an SRS, a brainstorm, a schema, a wireframe index — the skills read them
instead of asking questions you have already answered.

## What they will not do for you

Each skill closes by saying which of its findings a machine checked and which it did not. The
short version, worth internalising before you use any of them:

> A drawing that returns no warnings has passed **call shape**, **rendering** and **notation**.
> It has said nothing at all about whether it matches reality.

That last check is yours. The diagram is how you start the conversation that makes it true.
