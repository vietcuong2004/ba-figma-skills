---
name: ba-figma-prototype
description: Read or edit Figma Design screens, mockups and clickable prototypes in Chrome through the local BA Figma MCP bridge.
allowed-tools: Read, Glob, Grep, AskUserQuestion, Bash, mcp__ba-figma__figma_status, mcp__ba-figma__figma_docs, mcp__ba-figma__figma_read, mcp__ba-figma__figma_write, mcp__ba-figma__figma_rules, mcp__ba-figma__figma_diagram
user-invocable: true
---

# BA Figma screens and prototypes

## Connect and identify the file

- Discover `figma_status`, `figma_docs`, `figma_read`, `figma_write` and `figma_rules` from the local MCP server `ba-figma`. Use these tools for all BA Figma canvas operations. The Chrome extension FigBA must be ON in the target design tab. If unavailable, guide the user through the local installation in `docs/INSTALL.md#figma-web-chrome`.
- Call `figma_status`, check the connected file key against the requested Figma Design URL, and resolve the target page and selection with a small `figma_read`. When `pluginConnected` is null, use a read to check the bridge. If several tabs connect, pass the matching `file` and `page` or explicit `channel`. If the matching file is absent, ask the user to connect that tab. Never draw in another file.
- Read `figma_docs(section: "api")` and the relevant rules before writing with the BA Figma proxy. Use `figma_rules` to discover reusable components, styles and variables. Read the relevant source, content images and fonts.

## Draw screens

- Create editable text, vector icons, component instances and a frame hierarchy. Use real components and bind the matching variables and text styles where possible.
- Preserve existing work. Put new frames in clear space on the requested page. Ask before creating pages or deleting user-created layers.
- Return created or modified IDs, dimensions and changes. After an error, use the tool's retry guidance and inspect the canvas if a partial write may have happened.
- Report whether a design derived from a live website was actually checked against a capture.

## Wire prototypes

Read the navigation rules from source and preserve unrelated interactions. Use the BA Figma proxy's `setReactions` and verify destination IDs, same-page top-level navigation targets and self-links.

State which behavior is simulated or implemented when relevant, including typing, dropdowns, calendars, loading/error states, downloads and persistence.
Use simulated data and interactions for actions that would create bookings, send messages, change authentication or transfer money.

## Visual userflow with screen previews

Load `ba-figma-userflow` and the shared `../ba-figma-diagram-rules.md`. Use source-derived nodes and labelled edges. Match each `screenId` to the original artboard. Use `figma_diagram` or the documented BA Figma proxy to create a linked userflow. If preview thumbnails are requested, clone the artboards as editable previews, clear reactions in the previews and keep the outer box's navigation to the original artboard. Use `flow:<id>` and meaningful edge names for later edits.

Mark the scope of the flow and report missing artboards or unsupported states.

## Verify

Inspect the resulting hierarchy and one composition screenshot. Check visible text, intended clipping or scrolling, product fonts, image assets and prototype destination IDs. Run `figma_read` with op `layout_audit`. Report the checks actually completed and any limits on testing the interactions.
