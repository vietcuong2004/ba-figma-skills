const status = document.getElementById("status");
const extensionName = chrome.runtime.getManifest().name;
const brandIcon = document.getElementById("brand-icon");
const stateLabel = document.getElementById("state-label");
const toggle = document.getElementById("toggle");
const toggleLabel = document.getElementById("toggle-label");
const copy = document.getElementById("copy");
const copyLabel = document.getElementById("copy-label");
const connectionHelp = document.getElementById("connection-help");
const copyAction = "Sao chép thông tin lỗi";
let copyReset;

const labels = {
  idle: { status: "Chưa kết nối", action: "Kết nối" },
  connecting: { status: "Đang thiết lập bridge", action: "Đang kết nối…" },
  connected: { status: "Đã kết nối", action: "Ngắt kết nối" },
  error: { status: "Kết nối gặp lỗi", action: "Thử lại" },
};

function setText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function renderConnection(state, message, pending = false) {
  const iconPath = state === "connected" ? "icons/favicon-128.png" : "icons/favicon-off-128.png";
  if (brandIcon.getAttribute("src") !== iconPath) brandIcon.setAttribute("src", iconPath);
  if (state !== "error" || status.textContent !== message) {
    clearTimeout(copyReset);
    setText(copyLabel, copyAction);
  }
  connectionHelp.hidden = state !== "error";
  document.body.dataset.connection = state;
  setText(stateLabel, labels[state].status);
  setText(status, message);
  setText(toggleLabel, labels[state].action);
  toggle.disabled = pending || state === "connecting";
  toggle.setAttribute("aria-busy", String(state === "connecting"));
}

async function initialize() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) throw new Error("Chrome chưa có tab đang mở.");
  const target = { tabId: tab.id };
  let connectionError = "";
  let toggling = false;

  async function refresh() {
    const [badge, title] = await Promise.all([
      chrome.action.getBadgeText(target),
      chrome.action.getTitle(target),
    ]);
    const prefix = `${extensionName} – `;
    const detail = title === extensionName ? "" : title.startsWith(prefix) ? title.slice(prefix.length) : title;
    const defaultMessage = "Mở file Figma Design rồi bấm Kết nối.";
    if (connectionError || badge === "!") {
      renderConnection("error", connectionError || detail, toggling);
    } else if (detail.startsWith("Connected to ")) {
      const fileName = detail.slice("Connected to ".length).replace(/\.$/, "");
      renderConnection("connected", `File Figma: ${fileName}`, toggling);
    } else if (badge === "…") {
      const port = /^Connecting on port (\d+)$/.exec(detail)?.[1];
      renderConnection("connecting", port ? `Đang kết nối máy chủ cục bộ qua cổng ${port}.` : "Đang chuẩn bị kết nối với tab Figma.");
    } else {
      const message = !detail || detail === "Disconnected. Click to connect." ? defaultMessage : detail;
      renderConnection("idle", message, toggling);
    }
  }

  toggle.addEventListener("click", async () => {
    toggling = true;
    toggle.disabled = true;
    connectionError = "";
    try {
      const result = await chrome.runtime.sendMessage({ type: "toggle-connection", tabId: tab.id });
      if (!result?.ok) throw new Error(result?.message || "Không nhận được phản hồi từ tiện ích.");
    } catch (error) {
      connectionError = error.message;
    } finally {
      toggling = false;
      await refresh();
    }
  });

  await refresh();
  setInterval(() => void refresh().catch(() => {}), 350);
}

copy.addEventListener("click", async () => {
  clearTimeout(copyReset);
  try {
    await navigator.clipboard.writeText(status.textContent);
    setText(copyLabel, "Đã sao chép lỗi");
    copyReset = setTimeout(() => setText(copyLabel, copyAction), 1500);
  } catch {
    window.getSelection()?.selectAllChildren(status);
    setText(copyLabel, "Nhấn Ctrl+C để sao chép");
  }
});

void initialize().catch(error => {
  renderConnection("error", error.message, true);
});
