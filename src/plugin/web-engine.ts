/// <reference types="@figma/plugin-typings" />
import { BridgeRequest, BridgeResponse, ErrorCode, PluginHello, PROTOCOL_VERSION } from "../shared/protocol.js";
import { dispatchRequest } from "./dispatch.js";
import { installDiagramLive } from "./diagram-live.js";
import { bindEditorApi } from "./web-api.js";

declare const __VERSION__: string;
declare const __BUILD__: string;

interface EditorState {
  hello: PluginHello;
  selection: string[];
  progress: BridgeResponse[];
  busy: boolean;
}

type StartupResult = { ready: true; state: EditorState } | { ready: false; message: string };

interface WebEngine {
  state(): EditorState;
  isBusy(): boolean;
  run(request: BridgeRequest): Promise<BridgeResponse>;
  stop(): void;
}

// Chrome runs this bundle in the selected editor's main world, where Figma
// exposes its documented Plugin API. The extension owns the socket and calls
// only these fixed methods; no code is received or evaluated from the socket.
const page = globalThis as unknown as {
  location: { pathname: string };
  figma?: PluginAPI;
  baFigmaRegister?: (api: PluginAPI) => string;
  __baFigmaRegisteredEditor?: { fileKey: string; api: PluginAPI };
  __baFigmaWebBridgeStart?: (fileKey: string) => StartupResult;
  __baFigmaWebBridge?: WebEngine;
};

function currentFileKey(): string | undefined {
  return /^\/(?:design|file)\/([^/]+)/.exec(page.location.pathname)?.[1];
}

page.baFigmaRegister = (api) => {
  const fileKey = currentFileKey();
  if (!fileKey || !api?.currentPage || !api.root || typeof api.createFrame !== "function") {
    throw new Error("Open the Figma Design editor and register its Plugin API from the top console.");
  }
  if (api.fileKey && api.fileKey !== fileKey) {
    throw new Error("This Figma Plugin API belongs to a different file.");
  }
  page.__baFigmaRegisteredEditor = { fileKey, api };
  return "Figma API registered for this tab. Click Connect in FigBA.";
};

page.__baFigmaWebBridgeStart = (fileKey) => {
  if (currentFileKey() !== fileKey) {
    throw new Error("The connected Figma file changed. Connect this tab again.");
  }
  const registered = page.__baFigmaRegisteredEditor;
  const api = registered?.fileKey === fileKey ? registered.api : page.figma;
  if (!api) {
    return { ready: false, message: "Figma API unavailable to the extension. If figma is available in this tab's Console (top), run baFigmaRegister(figma) there, then connect again." };
  }
  if (!api.currentPage || !api.root) {
    return { ready: false, message: "Figma Plugin API is present, but the current page or document is unavailable." };
  }
  if (api.editorType && api.editorType !== "figma") {
    throw new Error(`Open a Figma Design file. Current editor: ${api.editorType}.`);
  }

  const previous = page.__baFigmaWebBridge;
  if (previous?.isBusy()) throw new Error("A BA Figma operation is still running.");
  previous?.stop();
  bindEditorApi(api);

  let active = true;
  let busy = false;
  const progress: BridgeResponse[] = [];
  let stopLive: (() => void) | undefined;

  function checkFile(): void {
    if (!active || currentFileKey() !== fileKey) {
      throw new Error("The connected Figma file changed. Connect this tab again.");
    }
  }

  const engine: WebEngine = {
    isBusy: () => busy,
    state() {
      checkFile();
      const currentPage = figma.currentPage;
      return {
        hello: {
          type: "hello", protocolVersion: PROTOCOL_VERSION, pluginVersion: __VERSION__,
          pluginBuild: __BUILD__, fileKey, fileName: figma.root.name,
          pageName: currentPage.name, editorType: figma.editorType || "figma",
        },
        selection: Array.from(currentPage.selection ?? [], node => node.id),
        progress: progress.splice(0), busy,
      };
    },
    async run(request) {
      checkFile();
      if (busy) return { id: request.id, ok: false, error: { code: ErrorCode.INVALID_PARAMS, message: "Previous Figma operation is still running." } };
      busy = true;
      try {
        return await dispatchRequest(request, (done, total, note) => {
          progress.push({ id: request.id, ok: true, progress: { done, total, note } });
        });
      } finally {
        busy = false;
        if (!active) delete page.__baFigmaWebBridge;
      }
    },
    stop() {
      active = false;
      stopLive?.();
      if (!busy) delete page.__baFigmaWebBridge;
    },
  };

  const state = engine.state();
  // Some editor contexts lack events. Explicit reflow remains available.
  try { stopLive = installDiagramLive(); } catch { /* explicit reflow remains available */ }
  page.__baFigmaWebBridge = engine;
  return { ready: true, state };
};
