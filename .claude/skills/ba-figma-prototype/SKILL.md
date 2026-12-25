---
name: ba-figma-prototype
description: Read or edit Figma Design screens, mockups and click-through prototypes by file link through Figma's remote MCP. Use the BA Figma bridge only when the user asks for the desktop workflow.
allowed-tools: Read, Glob, Grep, AskUserQuestion, Bash, mcp__figma__whoami, mcp__figma__get_metadata, mcp__figma__get_design_context, mcp__figma__get_screenshot, mcp__figma__use_figma, mcp__ba-figma__figma_status, mcp__ba-figma__figma_docs, mcp__ba-figma__figma_read, mcp__ba-figma__figma_write
user-invocable: true
---

# BA Figma screens and prototypes

## Connect and identify the file

- Use Figma's official remote MCP for Chrome and other browsers. Discover `whoami`, `get_metadata`, `get_design_context`, `get_screenshot` and `use_figma` by their tool descriptions and use the identifiers exposed by your client. The Figma plugin may prefix their names. Verify authorization with `whoami` when it is available.
- Use the Figma Design URL from the user or the active task. Resolve the intended page or frame with a read. A selection link identifies the node to inspect. A file link by itself may require a page name or node ID. If the connection is missing, follow [Figma's remote setup](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/) and have the user authorize access in the browser.
- Before calling `use_figma`, load Figma's `figma-use` skill. For visible design changes also load `figma-generate-design`. Find both in your Figma plugin if the client prefixes their names, and pass the skill names as required by the tool. Use the native Figma Plugin API. Set the resolved page in each call and reuse any session ID Figma supplies as documented by the tool.
- Read the relevant source and design system. Reuse components, styles, variables, content images and fonts available to the Figma account.

If the user explicitly asks for the desktop workflow, discover `figma_status`, `figma_docs`, `figma_read` and `figma_write` from BA Figma. An unknown `pluginConnected` result can be checked with a small read. Use the file and page reported by the plugin, pass `file` and `page` when there are multiple channels, and read `figma_docs(section: "api")` before writing with the BA Figma proxy.

## Draw screens

- Create editable text, vector icons, component instances and a frame hierarchy. Use real components and bind the matching variables and text styles where possible.
- Preserve existing work. Put new frames in clear space on the requested page. Ask before creating pages or deleting user-created layers.
- Return created or modified IDs, dimensions and changes. After an error, use the tool's retry guidance and inspect the canvas if a partial write may have happened.
- Report whether a design derived from a live website was actually checked against a capture.

## Wire prototypes

Read the navigation rules from source and preserve unrelated interactions. In the remote workflow use the native prototype API for reactions and verify destination IDs, same-page top-level navigation targets and self-links. In a BA Figma desktop session use the proxy's `setReactions`.

State which behavior is simulated or implemented when relevant, including typing, dropdowns, calendars, loading/error states, downloads and persistence.
Use simulated data and interactions for actions that would create bookings, send messages, change authentication or transfer money.

## Visual userflow with screen previews

Load `ba-figma-userflow` and the shared `../ba-figma-diagram-rules.md`. Use source-derived nodes and labelled edges. Match each `screenId` to the original artboard. In a web session, use the planned layout and native API to create a linked userflow. If preview thumbnails are requested, clone the artboards as editable previews, clear reactions in the previews and keep the outer box's navigation to the original artboard. Use `flow:<id>` and meaningful edge names for later edits.

Mark the scope of the flow and report missing artboards or unsupported states.

## Verify

Inspect the resulting hierarchy and one composition screenshot. Check visible text, intended clipping or scrolling, product fonts, image assets and prototype destination IDs. In a BA Figma desktop session also run `layout_audit`. Report the checks actually completed and any limits on testing the interactions.
