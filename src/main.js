const { app, BrowserWindow, shell, session, ipcMain, clipboard, screen, Menu, nativeTheme, dialog, safeStorage } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const { createUpdateController } = require("./updater");
const { APP_NAME, applyIdentity } = require("./identity");
const {createStudioChatGPT, USAGE_URL} = require("./chatgpt");

// Keep the existing local profile, drafts, themes and Suno session.
applyIdentity(app, fs, process.platform);

const localFile = path.join(__dirname, "index.html");
const localURL = pathToFileURL(localFile).href;
const services = {
  "persist:suno-studio": "https://suno.com/create"
};
// Only official Suno and ChatGPT usage-settings URLs can be opened by local UI.
const externalSites = new Set([...Object.values(services), USAGE_URL]);
const trusted = (event) => event.senderFrame?.url === localURL && !!BrowserWindow.fromWebContents(event.sender);
let mainWindow;
let updates;
let chatController;
let chatInitialization;
async function getChatController() {
  if (!chatInitialization) chatInitialization = createStudioChatGPT({app, safeStorage, shell}).then(c => { chatController = c; return c; }).catch(() => null);
  return chatInitialization;
}

function secureSession(partition) {
  const isolated = session.fromPartition(partition);
  const origins = new Set(["https://suno.com", "https://www.suno.com"]);
  const permitted = (origin, permission) => origins.has(origin) &&
    ["clipboard-read", "clipboard-sanitized-write"].includes(permission);
  isolated.setPermissionRequestHandler((_wc, permission, callback, details) => {
    let origin;
    try { origin = new URL(details.requestingUrl).origin; } catch (_) {}
    callback(!!origin && permitted(origin, permission));
  });
  isolated.setPermissionCheckHandler((_wc, permission, origin) => permitted(origin, permission));
}

function toggleFullscreen() {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setFullScreen(!mainWindow.isFullScreen());
}

function createWindow() {
  Object.keys(services).forEach(secureSession);
  const edge = screen.getAllDisplays().find(d =>
    /xeneon\s*edge/i.test(d.label || "") ||
    Math.abs(d.size.width / d.size.height - 2560 / 720) < 0.12);
  const bounds = edge?.bounds;
  const win = new BrowserWindow({
    ...(bounds ? { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height } : { width: 1900, height: 720 }),
    minWidth: 800, minHeight: 480, backgroundColor: "#000000",
    title: APP_NAME, icon: path.join(__dirname, "assets", "aeronation.png"), autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: true,
      webSecurity: true
    }
  });
  mainWindow = win;
  win.webContents.on("will-navigate", (event, url) => { if (url !== localURL) event.preventDefault(); });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-attach-webview", (event, preferences, params) => {
    if (!Object.hasOwn(services, params.partition) || params.src !== services[params.partition]) {
      event.preventDefault(); return;
    }
    delete preferences.preload;
    delete preferences.preloadURL;
    Object.assign(preferences, { nodeIntegration: false, nodeIntegrationInSubFrames: false, nodeIntegrationInWorker: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false });
  });
  win.webContents.on("did-attach-webview", (_event, guest) => {
    // Keep site-owned HTTPS popup flows inside the guest's own browser session.
    // No local composer preload, Node privileges or cross-session access.
    guest.setWindowOpenHandler(({ url }) => {
      if (!url.startsWith("https://")) return { action: "deny" };
      return { action: "allow", overrideBrowserWindowOptions: {
        parent: win, width: 850, height: 620, autoHideMenuBar: true,
        webPreferences: { session: guest.session, nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false }
      }};
    });
    guest.on("context-menu", (_event, params) => {
      // Touch/long-press copy and paste without giving the website a local IPC bridge.
      const flags = params.editFlags;
      const items = [
        { label: "Copy", enabled: flags.canCopy, click: () => guest.copy() },
        { label: "Paste", enabled: flags.canPaste, click: () => guest.paste() },
        { label: "Select all", enabled: flags.canSelectAll, click: () => guest.selectAll() }
      ];
      if (params.isEditable || flags.canCopy) Menu.buildFromTemplate(items).popup({ window: win });
    });
    guest.on("will-navigate", (event, url) => { if (!url.startsWith("https://")) event.preventDefault(); });
    guest.on("will-redirect", (event, url) => { if (!url.startsWith("https://")) event.preventDefault(); });
  });
  win.once("ready-to-show", () => {
    win.show();
    if (edge) win.setFullScreen(true);
  });
  win.on("closed", () => { mainWindow = null; });
  win.loadFile(localFile);
}

// F11 works even while typing inside the embedded sites.
app.on("web-contents-created", (_event, contents) => {
  contents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "F11" && !input.isAutoRepeat) {
      event.preventDefault(); toggleFullscreen();
    }
  });
});
ipcMain.handle("studio:copy", (event, text) => {
  if (!trusted(event) || typeof text !== "string" || text.length > 100000) return false;
  clipboard.writeText(text); return true;
});
ipcMain.handle("studio:paste", (event) => {
  if (!trusted(event)) return "";
  return clipboard.readText().slice(0,100000);
});
ipcMain.handle("studio:external", async (event, url) => {
  if (!trusted(event) || !externalSites.has(url)) return false;
  await shell.openExternal(url); return true;
});
// No remote website gets this IPC bridge. All credentials remain in the main
// process and in Windows-protected storage. Renderer only gets display data.
async function chatCall(event, handler) {
  if (!trusted(event)) return {ok:false,error:{message:"Untrusted request."}};
  const controller = await getChatController();
  if (!controller) return {ok:false,error:{message:"ChatGPT account storage is unavailable. Run the installed Windows app."}};
  return handler(controller);
}
ipcMain.handle("studio:chat-state", event => chatCall(event, c => c.state()));
ipcMain.handle("studio:chat-signin", (event, id, add) => chatCall(event, async c => {
  const result = await c.signIn(typeof id === "string" ? id.slice(0,100) : "", add === true);
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
  return result;
}));
ipcMain.handle("studio:chat-select", (event, id) => chatCall(event, c => c.select(typeof id === "string" ? id.slice(0,100) : "")));
ipcMain.handle("studio:chat-disconnect", event => chatCall(event, c => c.disconnect()));
ipcMain.handle("studio:chat-generate", (event, model, prompt) => chatCall(event, c => c.generate(model,prompt)));
ipcMain.handle("studio:chat-clear", event => chatCall(event, c => c.clear()));
ipcMain.on("studio:chat-cancel-signin", event => { if (trusted(event)) chatController?.cancelSignIn(); });
ipcMain.on("studio:chat-cancel", event => { if (trusted(event)) chatController?.cancel(); });
app.on("before-quit", () => {chatController?.cancelSignIn();chatController?.cancel();});

ipcMain.on("studio:fullscreen", (event) => { if (trusted(event)) toggleFullscreen(); });
ipcMain.on("studio:keyboard", (event) => {
  if (!trusted(event) || process.platform !== "win32") return;
  const tabTip = path.join(process.env.ProgramFiles || "C:\\Program Files", "Common Files", "microsoft shared", "ink", "TabTip.exe");
  const child = spawn(fs.existsSync(tabTip) ? tabTip : "osk.exe", [], { detached: true, stdio: "ignore" });
  child.on("error", () => {}); child.unref();
});

// The selected video path is private to this local app. Only the trusted
// composer can obtain it; a website guest cannot select or read local files.
const backgroundFile = () => path.join(app.getPath("userData"), "studio-background.json");
const videoExtensions = new Set([".mp4", ".webm", ".m4v", ".mov", ".ogv"]);
function describeBackground(file) {
  if (typeof file !== "string" || !path.isAbsolute(file) || !videoExtensions.has(path.extname(file).toLowerCase())) return null;
  const name = path.basename(file);
  try {
    if (!fs.statSync(file).isFile()) throw new Error("Not a file");
    return { name, url: pathToFileURL(file).href };
  } catch (_) { return { name, error: "Video file is missing or unavailable. Choose it again." }; }
}
ipcMain.handle("studio:background-get", (event) => {
  if (!trusted(event)) return null;
  try { return describeBackground(JSON.parse(fs.readFileSync(backgroundFile(), "utf8")).file); }
  catch (_) { return null; }
});
ipcMain.handle("studio:background-choose", async (event) => {
  if (!trusted(event)) return null;
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Choose a Studio background video",
      properties: ["openFile"],
      filters: [{ name: "Video files", extensions: ["mp4", "webm", "m4v", "mov", "ogv"] }]
    });
    if (result.canceled || !result.filePaths.length) return null;
    const file = result.filePaths[0], info = describeBackground(file);
    if (!info || !info.url) return { error: "Choose a supported local video file." };
    fs.writeFileSync(backgroundFile(), JSON.stringify({ file }), "utf8");
    return info;
  } catch (_) { return { error: "Could not select or save the video. Try again." }; }
});
ipcMain.handle("studio:background-clear", (event) => {
  if (!trusted(event)) return false;
  try { fs.rmSync(backgroundFile(), { force: true }); return true; }
  catch (_) { return false; }
});

ipcMain.handle("studio:update-status", event => trusted(event) ? updates?.getState() || null : null);
ipcMain.handle("studio:update-check", async event => {
  if (!trusted(event) || !updates) return false;
  return updates.check();
});
ipcMain.handle("studio:update-install", event => {
  if (!trusted(event) || !updates) return false;
  return updates.install();
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.whenReady().then(() => {
    nativeTheme.themeSource = "dark";
    createWindow();
    // electron-builder generates app-update.yml for a configured GitHub release feed.
    // Never make an unpackaged/source install download or execute an installer.
    let updater = null;
    const enabled = process.platform === "win32" && app.isPackaged &&
      fs.existsSync(path.join(process.resourcesPath, "app-update.yml"));
    if (enabled) {
      try { updater = require("electron-updater").autoUpdater; } catch (_) {}
    }
    updates = createUpdateController({
      version: app.getVersion(),
      updater,
      unavailableReason: enabled ? "Updater unavailable. Reinstall the latest GitHub release." :
        "Automatic updates require the installed Windows release, built for your GitHub repository.",
      emit: state => {
        if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
          mainWindow.webContents.send("studio:update-state", state);
        }
      }
    });
    updates.start();
    app.on("activate", () => { if (!mainWindow) createWindow(); });
  });
}
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
