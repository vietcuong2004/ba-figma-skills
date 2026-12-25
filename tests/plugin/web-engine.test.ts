import { describe, it, expect, beforeEach, afterEach } from "vitest";

const CLOSED_MSG = "Attempted access to object created in plugin, but the plugin has already been closed";

function makeLiveApi(fileKey: string, fileName = "Demo File", pageName = "Page 1"): PluginAPI {
  return {
    fileKey,
    editorType: "figma",
    root: { name: fileName },
    currentPage: { name: pageName, selection: [] },
    createFrame: () => ({} as FrameNode),
  } as unknown as PluginAPI;
}

function makeClosedApi(fileKey: string): PluginAPI {
  return {
    fileKey,
    editorType: "figma",
    createFrame: () => ({} as FrameNode),
    get root() {
      throw new Error(CLOSED_MSG);
    },
    get currentPage() {
      throw new Error(CLOSED_MSG);
    },
  } as unknown as PluginAPI;
}

describe("web-engine closed-plugin recovery & auto-register", () => {
  const g = globalThis as unknown as Record<string, unknown>;
  let savedLocation: unknown;
  let savedFigma: unknown;

  beforeEach(() => {
    savedLocation = g.location;
    savedFigma = g.figma;
    g.location = { pathname: "/design/FILE123/Test-Design" };
    delete g.__baFigmaRegisteredEditor;
    delete g.__baFigmaWebBridge;
    if (g.__baFigmaAutoRegisterTimer !== undefined) {
      clearInterval(g.__baFigmaAutoRegisterTimer as ReturnType<typeof setInterval>);
      delete g.__baFigmaAutoRegisterTimer;
    }
    g.__VERSION__ = "0.3.0";
    g.__BUILD__ = "test";
  });

  afterEach(() => {
    if (g.__baFigmaAutoRegisterTimer !== undefined) {
      clearInterval(g.__baFigmaAutoRegisterTimer as ReturnType<typeof setInterval>);
      delete g.__baFigmaAutoRegisterTimer;
    }
    delete g.__baFigmaRegisteredEditor;
    delete g.__baFigmaWebBridge;
    g.location = savedLocation;
    if (savedFigma === undefined) delete g.figma;
    else g.figma = savedFigma;
  });

  it("clears stale closed registered API and falls back to live global figma", async () => {
    const live = makeLiveApi("FILE123", "Live File", "Home");
    g.figma = live;
    await import("../../src/plugin/web-engine.js");

    // Simulate a previously registered plugin API that was later closed.
    g.__baFigmaRegisteredEditor = { fileKey: "FILE123", api: makeClosedApi("FILE123") };

    const start = g.__baFigmaWebBridgeStart as (k: string) => { ready: boolean; state?: { hello: { fileName: string } }; message?: string };
    const result = start("FILE123");
    expect(result.ready).toBe(true);
    expect(result.state?.hello.fileName).toBe("Live File");
    expect((g.__baFigmaRegisteredEditor as { api: PluginAPI }).api).toBe(live);
  });

  it("returns ready:false with closed:true when only a closed plugin API exists", async () => {
    const closed = makeClosedApi("FILE123");
    g.figma = closed;
    await import("../../src/plugin/web-engine.js");

    const start = g.__baFigmaWebBridgeStart as (k: string, c?: PluginAPI) => { ready: boolean; closed?: boolean; message?: string };
    const result = start("FILE123", closed);
    expect(result.ready).toBe(false);
    expect(result.closed).toBe(true);
    expect(result.message).toMatch(/đã bị đóng/i);
    expect(g.__baFigmaRegisteredEditor).toBeUndefined();
  });

  it("auto-rebinds during state() if previous API closes and a fresh global figma exists", async () => {
    let closedNow = false;
    const firstApi = {
      fileKey: "FILE123",
      editorType: "figma",
      createFrame: () => ({} as FrameNode),
      get root() {
        if (closedNow) throw new Error(CLOSED_MSG);
        return { name: "File V1" };
      },
      get currentPage() {
        if (closedNow) throw new Error(CLOSED_MSG);
        return { name: "Page 1", selection: [] };
      },
    } as unknown as PluginAPI;
    g.figma = firstApi;
    await import("../../src/plugin/web-engine.js");

    const start = g.__baFigmaWebBridgeStart as (k: string) => { ready: boolean };
    expect(start("FILE123").ready).toBe(true);

    // Now firstApi closes, and Figma mounts a fresh live API on globalThis.figma
    closedNow = true;
    const secondApi = makeLiveApi("FILE123", "File V2", "Page 2");
    g.figma = secondApi;

    const engine = g.__baFigmaWebBridge as { state(): { hello: { fileName: string; pageName: string } } };
    const nextState = engine.state();
    expect(nextState.hello.fileName).toBe("File V2");
    expect(nextState.hello.pageName).toBe("Page 2");
  });

  it("throws pluginClosed error on pre-flight run() if API closed and no fresh API exists", async () => {
    let closedNow = false;
    const api = {
      fileKey: "FILE123",
      editorType: "figma",
      createFrame: () => ({} as FrameNode),
      get root() {
        if (closedNow) throw new Error(CLOSED_MSG);
        return { name: "File V1" };
      },
      get currentPage() {
        if (closedNow) throw new Error(CLOSED_MSG);
        return { name: "Page 1", selection: [] };
      },
    } as unknown as PluginAPI;
    g.figma = api;
    await import("../../src/plugin/web-engine.js");

    const start = g.__baFigmaWebBridgeStart as (k: string) => { ready: boolean };
    expect(start("FILE123").ready).toBe(true);

    closedNow = true;
    const engine = g.__baFigmaWebBridge as { run(req: unknown): Promise<unknown> };
    await expect(engine.run({ id: "req-1", op: "get_page_info" })).rejects.toMatchObject({
      pluginClosed: true,
    });
  });

  it("returns ready:false with wrongFile:true when window.figma still holds an older fileKey", async () => {
    const oldFileApi = makeLiveApi("OLD_FILE_KEY", "Old File", "Page 1");
    g.figma = oldFileApi;
    await import("../../src/plugin/web-engine.js");

    const start = g.__baFigmaWebBridgeStart as (k: string, c?: PluginAPI) => { ready: boolean; wrongFile?: boolean; message?: string };
    const result = start("FILE123", oldFileApi);
    expect(result.ready).toBe(false);
    expect(result.wrongFile).toBe(true);
    expect(result.message).toMatch(/OLD_FILE_KEY/);
  });

  it("rejects baFigmaRegister when passed a closed plugin API", async () => {
    await import("../../src/plugin/web-engine.js");
    const register = g.baFigmaRegister as (api: PluginAPI) => string;
    expect(() => register(makeClosedApi("FILE123"))).toThrow(/đã bị đóng/i);
    expect(g.__baFigmaRegisteredEditor).toBeUndefined();
  });
});
