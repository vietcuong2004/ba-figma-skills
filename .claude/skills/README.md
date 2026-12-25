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

For Codex and Figma web, use the [Figma web setup](../../docs/INSTALL.md#figma-web-chrome). The skills use Figma's remote MCP by file link and run the BA Figma diagram planner locally. The shared rules describe both workflows.

Copy the whole directory into your workspace's skills folder, keeping the layout — the
`SKILL.md` files reference `../ba-figma-diagram-rules.md` by relative path. They live under
`.claude/skills/` in this repo, which is both their home and the folder you copy from: an
agent working in the MCP repo itself gets them for free.

**Claude Code**

```bash
mkdir -p .claude/skills
cp -R /path/to/ba-figma-mcp/.claude/skills/* .claude/skills/
```

For every project rather than one, copy to `~/.claude/skills/` instead.

**Anything else** — point your agent at the folder:

```
Read the .claude/skills/ folder of the ba-figma-mcp package and install the seven skills
the way this tool expects them.
```

The desktop instructions use the server registered as `ba-figma`. The web instructions
use the official remote Figma server, registered as `figma` in the project configuration.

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
