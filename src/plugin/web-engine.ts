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

type StartupResult =
  | { ready: true; state: EditorState }
  | { ready: false; closed?: boolean; wrongFile?: boolean; message: string };

function makeClosedError(): Error & { pluginClosed: true } {
  const error = new Error(CLOSED_PLUGIN_MESSAGE) as Error & { pluginClosed: true };
  error.pluginClosed = true;
  return error;
}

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
  __baFigmaWebBridgeStart?: (fileKey: string, candidateApi?: PluginAPI) => StartupResult;
  __baFigmaWebBridge?: WebEngine;
  __baFigmaAutoRegisterTimer?: ReturnType<typeof setInterval>;
};

const CLOSED_PLUGIN_RE = /plugin has already been closed|attempted access to object created in plugin/i;
const CLOSED_PLUGIN_MESSAGE =
  "Figma Plugin API đã bị đóng (plugin trước đó đã tắt). Hãy mở lại plugin trong Figma hoặc tải lại tab Figma rồi thử kết nối lại.";

export function isClosedPluginError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return CLOSED_PLUGIN_RE.test(message);
}

function currentFileKey(): string | undefined {
  return /^\/(?:design|file)\/([^/]+)/.exec(page.location.pathname)?.[1];
}

type ProbeResult =
  | { ok: true; api: PluginAPI }
  | { ok: false; closed: boolean; wrongEditor?: string; wrongFile?: boolean; reason: string };

function probeEditorApi(api: PluginAPI | undefined, fileKey: string): ProbeResult {
  if (!api) return { ok: false, closed: false, reason: "missing" };
  try {
    if (typeof api.createFrame !== "function") {
      return { ok: false, closed: false, reason: "incomplete" };
    }
    const apiFileKey = api.fileKey;
    if (apiFileKey && apiFileKey !== fileKey) {
      return { ok: false, closed: false, wrongFile: true, reason: "wrong-file" };
    }
    const editorType = api.editorType;
    if (editorType && editorType !== "figma") {
      return { ok: false, closed: false, wrongEditor: editorType, reason: "wrong-editor" };
    }
    const root = api.root;
    const currentPage = api.currentPage;
    if (!root || !currentPage) {
      return { ok: false, closed: false, reason: "unavailable" };
    }
    // Touch live properties so a stale proxy from a closed plugin fails here
    // instead of poisoning the bridge later during poll() or run().
    void root.name;
    void currentPage.name;
    return { ok: true, api };
  } catch (error) {
    if (isClosedPluginError(error)) {
      return { ok: false, closed: true, reason: "closed" };
    }
    throw error;
  }
}

function readGlobalFigma(): PluginAPI | undefined {
  try {
    return page.figma;
  } catch {
    return undefined;
  }
}

function tryAutoRegister(fileKey = currentFileKey()): PluginAPI | undefined {
  if (!fileKey) return undefined;
  const registered = page.__baFigmaRegisteredEditor;
  if (registered) {
    if (registered.fileKey === fileKey) {
      const checked = probeEditorApi(registered.api, fileKey);
      if (checked.ok) return checked.api;
    }
    // Clear stale, closed, or wrong-file registration so it never sticks.
    delete page.__baFigmaRegisteredEditor;
  }
  const candidate = readGlobalFigma();
  const checked = probeEditorApi(candidate, fileKey);
  if (checked.ok) {
    page.__baFigmaRegisteredEditor = { fileKey, api: checked.api };
    return checked.api;
  }
  return undefined;
}

function installAutoRegisterWatcher(): void {
  if (page.__baFigmaAutoRegisterTimer !== undefined) return;
  page.__baFigmaAutoRegisterTimer = setInterval(() => {
    try {
      tryAutoRegister();
    } catch { /* ignore transient errors while Figma loads */ }
  }, 1000);
}

page.baFigmaRegister = (api) => {
  const fileKey = currentFileKey();
  if (!fileKey) {
    throw new Error("Open the Figma Design editor and register its Plugin API from the top console.");
  }
  const checked = probeEditorApi(api, fileKey);
  if (!checked.ok) {
    if (checked.closed) throw new Error(CLOSED_PLUGIN_MESSAGE);
    if (checked.wrongFile) throw new Error("This Figma Plugin API belongs to a different file.");
    if (checked.wrongEditor) throw new Error(`Open a Figma Design file. Current editor: ${checked.wrongEditor}.`);
    throw new Error("Open the Figma Design editor and register its Plugin API from the top console.");
  }
  page.__baFigmaRegisteredEditor = { fileKey, api: checked.api };
  return "Figma API registered for this tab. Click Connect in FigBA.";
};

// Automatically detect & register as soon as this script runs in the tab.
try { tryAutoRegister(); } catch { /* wait for editor */ }
installAutoRegisterWatcher();

page.__baFigmaWebBridgeStart = (fileKey, candidateApi) => {
  if (currentFileKey() !== fileKey) {
    throw new Error("The connected Figma file changed. Connect this tab again.");
  }

  let closedDetected = false;
  let lastReason = "missing";
  let wrongFileKey: string | undefined;
  let api: PluginAPI | undefined;

  const registered = page.__baFigmaRegisteredEditor;
  if (registered?.fileKey === fileKey) {
    const regCheck = probeEditorApi(registered.api, fileKey);
    if (regCheck.ok) {
      api = regCheck.api;
    } else {
      delete page.__baFigmaRegisteredEditor;
      if (regCheck.closed) closedDetected = true;
      lastReason = regCheck.reason;
    }
  } else if (registered) {
    delete page.__baFigmaRegisteredEditor;
  }

  if (!api) {
    const candidate = candidateApi ?? readGlobalFigma();
    const globalCheck = probeEditorApi(candidate, fileKey);
    if (globalCheck.ok) {
      api = globalCheck.api;
      page.__baFigmaRegisteredEditor = { fileKey, api };
    } else {
      if (globalCheck.wrongEditor) {
        throw new Error(`Open a Figma Design file. Current editor: ${globalCheck.wrongEditor}.`);
      }
      if (globalCheck.closed) closedDetected = true;
      lastReason = globalCheck.reason;
      if (globalCheck.wrongFile) {
        try { wrongFileKey = candidate?.fileKey; } catch { /* ignore */ }
      }
    }
  }

  if (!api) {
    let message: string;
    if (closedDetected) {
      message = CLOSED_PLUGIN_MESSAGE;
    } else if (lastReason === "wrong-file") {
      message = `Figma API đang giữ file cũ (${wrongFileKey || "khác"}) thay vì file hiện tại (${fileKey}). Hãy tải lại tab Figma.`;
    } else if (lastReason === "incomplete") {
      message = "Figma API có mặt nhưng thiếu quyền chỉnh sửa (createFrame). Hãy kiểm tra xem bạn có quyền Edit file này không (không phải View-only).";
    } else if (lastReason === "unavailable") {
      message = "File Figma đang tải (document/currentPage chưa sẵn sàng). Vui lòng đợi tải xong.";
    } else {
      message = "Figma chưa tạo Plugin API (window.figma = undefined) trong tab này. Thường do file đang ở chế độ View-only (chỉ xem), chưa tải xong, hoặc cần mở một plugin trong Figma.";
    }
    return {
      ready: false,
      closed: closedDetected,
      wrongFile: lastReason === "wrong-file",
      message,
    };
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

  function tryRebindLiveApi(): boolean {
    delete page.__baFigmaRegisteredEditor;
    const fresh = tryAutoRegister(fileKey);
    if (!fresh) return false;
    bindEditorApi(fresh);
    try {
      stopLive?.();
      stopLive = installDiagramLive();
    } catch { /* explicit reflow remains available */ }
    return true;
  }

  function readState(): EditorState {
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
  }

  const engine: WebEngine = {
    isBusy: () => busy,
    state() {
      checkFile();
      try {
        return readState();
      } catch (error) {
        if (isClosedPluginError(error)) {
          if (tryRebindLiveApi()) return readState();
          engine.stop();
          throw makeClosedError();
        }
        throw error;
      }
    },
    async run(request) {
      checkFile();
      if (busy) return { id: request.id, ok: false, error: { code: ErrorCode.INVALID_PARAMS, message: "Previous Figma operation is still running." } };
      // Pre-flight check: if the bound plugin API closed while idle, try to
      // rebind a fresh live API before starting any write/read operation.
      const preflight = probeEditorApi(figma, fileKey);
      if (!preflight.ok && preflight.closed) {
        if (!tryRebindLiveApi()) {
          engine.stop();
          throw makeClosedError();
        }
      }
      busy = true;
      try {
        const res = await dispatchRequest(request, (done, total, note) => {
          progress.push({ id: request.id, ok: true, progress: { done, total, note } });
        });
        if (!res.ok && res.error && isClosedPluginError(res.error.message)) {
          if (!tryRebindLiveApi()) {
            engine.stop();
            throw makeClosedError();
          }
        }
        return res;
      } catch (error) {
        if (isClosedPluginError(error)) {
          if (!tryRebindLiveApi()) engine.stop();
          throw makeClosedError();
        }
        throw error;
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
