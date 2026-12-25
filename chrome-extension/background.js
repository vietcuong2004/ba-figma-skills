// One user-activated session per tab. The socket belongs to the extension,
// while Figma's documented Plugin API belongs to the selected editor.
const sessions = new Map();
const extensionName = chrome.runtime.getManifest().name;
const FIRST_PORT = 38470;
const PORT_COUNT = 10;
const EDITOR_READY_TIMEOUT_MS = 12_000;

function designKey(url) {
  try {
    const parsed = new URL(url);
    if (!["https://www.figma.com", "https://figma.com"].includes(parsed.origin)) return null;
    return /^\/(?:design|file)\/([^/]+)/.exec(parsed.pathname)?.[1] ?? null;
  } catch { return null; }
}

function updateAction(tabId, state, title) {
  const variant = state === "connected" ? "favicon" : "favicon-off";
  const path = {
    16: `icons/${variant}-16.png`,
    24: `icons/${variant}-24.png`,
    32: `icons/${variant}-32.png`,
  };
  const text = state === "connecting" ? "…" : state === "error" ? "!" : "";
  const background = state === "error" ? "#b91c1c" : "#475569";
  void chrome.action.setIcon({ tabId, path }).catch(() => {});
  void chrome.action.setBadgeBackgroundColor({ tabId, color: background }).catch(() => {});
  void chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  void chrome.action.setTitle({ tabId, title: `${extensionName} – ${title}` }).catch(() => {});
}

function current(session) { return sessions.get(session.tabId) === session; }

async function invoke(session, method, args = []) {
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: session.tabId, documentIds: [session.documentId] },
    world: "MAIN",
    func: async (name, parameters) => {
      // Chrome versions that omit InjectionResult.error still return this
      // envelope. Keep errors from the editor distinct from injection errors.
      try {
        if (name === "start") {
          const start = globalThis.__baFigmaWebBridgeStart;
          if (typeof start !== "function") throw new Error("BA Figma engine did not initialize in this tab.");
          return { ok: true, value: start(parameters[0]) };
        }
        const engine = globalThis.__baFigmaWebBridge;
        if (name === "stop") {
          engine?.stop();
          return { ok: true, value: null };
        }
        if (!engine) throw new Error("BA Figma engine is no longer available.");
        if (name === "state") return { ok: true, value: engine.state() };
        if (name === "run") return { ok: true, value: await engine.run(parameters[0]) };
        throw new Error("Unknown engine method.");
      } catch (error) {
        return { ok: false, message: error?.message || String(error) };
      }
    },
    args: [method, args],
  });
  const reply = result?.result;
  if (!reply) throw new Error(result?.error?.message || result?.error || "Chrome did not return a response from the Figma tab.");
  if (!reply.ok) throw new Error(reply.message);
  return reply.value;
}

async function waitForEditor(session) {
  const deadline = Date.now() + EDITOR_READY_TIMEOUT_MS;
  while (current(session)) {
    const startup = await invoke(session, "start", [session.fileKey]);
    if (startup.ready) return startup.state;
    if (Date.now() >= deadline) throw new Error(startup.message);
    await new Promise(resolve => setTimeout(resolve, 500));
  }
}

function send(session, message) {
  if (session.socket?.readyState === WebSocket.OPEN) session.socket.send(JSON.stringify(message));
}

async function disconnect(session, reason = "Disconnected. Click to connect.") {
  if (!current(session)) return;
  sessions.delete(session.tabId);
  clearTimeout(session.retry);
  clearInterval(session.poll);
  session.socket?.close();
  updateAction(session.tabId, "disconnected", reason);
  if (session.documentId) await invoke(session, "stop").catch(() => {});
}

async function poll(session) {
  if (!current(session) || session.polling) return;
  session.polling = true;
  try {
    const state = await invoke(session, "state");
    if (!current(session) || !state || state.hello.fileKey !== session.fileKey) throw new Error("Figma file changed.");
    for (const progress of state.progress) send(session, { type: "response", payload: progress });
    const prior = session.state;
    session.state = state;
    if (prior.hello.pageName !== state.hello.pageName || prior.hello.fileName !== state.hello.fileName) {
      send(session, { ...state.hello, channel: session.channel, resumeToken: session.resumeToken });
    }
    if (!session.running && !state.busy && (prior.hello.pageName !== state.hello.pageName || prior.selection.join() !== state.selection.join())) {
      send(session, { type: "context", reason: prior.hello.pageName !== state.hello.pageName ? "page" : "selection", fileName: state.hello.fileName, pageName: state.hello.pageName, at: Date.now() });
    }
  } catch (error) {
    if (current(session)) await connectionFailed(session, error.message);
  } finally { session.polling = false; }
}

function connect(session) {
  if (!current(session)) return;
  const port = FIRST_PORT + session.portIndex;
  updateAction(session.tabId, "connecting", `Connecting on port ${port}`);
  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  session.socket = socket;
  const openTimeout = setTimeout(() => socket.close(), 6000);
  socket.onopen = () => {
    send(session, { ...session.state.hello, channel: session.channel, resumeToken: session.resumeToken });
  };
  socket.onmessage = async (event) => {
    if (!current(session) || session.socket !== socket) return;
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === "assigned") {
      clearTimeout(openTimeout);
      session.channel = message.channel;
      session.resumeToken = message.resumeToken;
      session.attempts = 0;
      updateAction(session.tabId, "connected", `Connected to ${session.state.hello.fileName}.`);
    } else if (message.type === "ping") {
      send(session, { type: "pong", at: Date.now() });
    } else if (message.type === "request" && message.payload) {
      const request = message.payload;
      session.running = true;
      let response;
      try {
        response = await invoke(session, "run", [request]);
        if (!response || response.id !== request.id) throw new Error("Missing Figma response.");
      } catch (error) {
        response = { id: request.id, ok: false, error: { code: "INTERNAL", message: error.message, hint: "Check the canvas before retrying a write." } };
      } finally { session.running = false; }
      if (current(session) && session.socket === socket) send(session, { type: "response", payload: response });
    }
  };
  socket.onerror = () => {};
  socket.onclose = (event) => {
    clearTimeout(openTimeout);
    if (!current(session) || session.socket !== socket) return;
    if (event.reason === "replaced") {
      session.channel = null;
      session.resumeToken = null;
    }
    session.portIndex = (session.portIndex + 1) % PORT_COUNT;
    if (++session.attempts >= PORT_COUNT * 3) {
      void connectionFailed(session, "Local MCP server unavailable. Start the agent and reconnect.");
      return;
    }
    updateAction(session.tabId, "connecting", "Reconnecting to the local MCP server.");
    session.retry = setTimeout(() => connect(session), 800);
  };
}

async function connectionFailed(session, message) {
  await disconnect(session, message);
  if (!sessions.has(session.tabId)) updateAction(session.tabId, "error", message);
  console.error(`${extensionName} connection: ${message}`);
}

async function toggleConnection(tab) {
  const tabId = tab.id;
  if (tabId === undefined) return;
  const existing = sessions.get(tabId);
  if (existing) { await disconnect(existing); return; }
  const fileKey = designKey(tab.url);
  if (!fileKey) { updateAction(tabId, "error", "Open a Figma Design file first."); return; }
  const session = { tabId, fileKey, portIndex: 0, attempts: 0, channel: null, resumeToken: null };
  sessions.set(tabId, session);
  updateAction(tabId, "connecting", "Loading Figma Plugin API");
  try {
    const [injected] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", files: ["web-engine.js"] });
    session.documentId = injected?.documentId;
    if (!session.documentId) throw new Error("Could not initialize the Figma editor.");
    if (!current(session)) return;
    const state = await waitForEditor(session);
    if (!current(session)) {
      if (!sessions.has(tabId)) await invoke(session, "stop").catch(() => {});
      return;
    }
    session.state = state;
    session.poll = setInterval(() => void poll(session), 1000);
    connect(session);
  } catch (error) {
    if (!current(session)) return;
    const message = /could not load file.*web-engine\.js/i.test(error.message)
      ? `Missing web-engine.js. Run npm run build, then reload ${extensionName} in chrome://extensions.`
      : error.message;
    await connectionFailed(session, message);
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.url !== chrome.runtime.getURL("popup.html") || message?.type !== "toggle-connection") return;
  if (!Number.isInteger(message.tabId)) return;
  chrome.tabs.get(message.tabId)
    .then(toggleConnection)
    .then(() => reply({ ok: true }), error => reply({ ok: false, message: error.message }));
  return true;
});

chrome.tabs.onRemoved.addListener(tabId => {
  const session = sessions.get(tabId);
  if (session) void disconnect(session);
});
chrome.tabs.onUpdated.addListener((tabId, changes) => {
  const session = sessions.get(tabId);
  if (session && (changes.status === "loading" || (changes.url && designKey(changes.url) !== session.fileKey))) {
    void disconnect(session, "Page changed. Click to connect again.");
  }
});
