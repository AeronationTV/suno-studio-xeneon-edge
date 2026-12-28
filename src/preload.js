const { contextBridge, ipcRenderer } = require("electron");
// The local composer is the only renderer with this bridge. Website guests
// never receive it and run in distinct browser partitions.
contextBridge.exposeInMainWorld("studioBridge", {
  copyText: (text) => ipcRenderer.invoke("studio:copy", String(text ?? "")),
  readClipboard: () => ipcRenderer.invoke("studio:paste"),
  openExternal: (url) => ipcRenderer.invoke("studio:external", url),
  chatState: () => ipcRenderer.invoke("studio:chat-state"),
  chatSignIn: (id, add) => ipcRenderer.invoke("studio:chat-signin", id, add),
  chatSelect: id => ipcRenderer.invoke("studio:chat-select", id),
  chatDisconnect: () => ipcRenderer.invoke("studio:chat-disconnect"),
  chatGenerate: (model, prompt) => ipcRenderer.invoke("studio:chat-generate", model, prompt),
  chatClear: () => ipcRenderer.invoke("studio:chat-clear"),
  chatCancelSignIn: () => ipcRenderer.send("studio:chat-cancel-signin"),
  chatCancel: () => ipcRenderer.send("studio:chat-cancel"),
  toggleFullscreen: () => ipcRenderer.send("studio:fullscreen"),
  openTouchKeyboard: () => ipcRenderer.send("studio:keyboard"),
  chooseBackgroundVideo: () => ipcRenderer.invoke("studio:background-choose"),
  getBackgroundVideo: () => ipcRenderer.invoke("studio:background-get"),
  clearBackgroundVideo: () => ipcRenderer.invoke("studio:background-clear"),
  getUpdateStatus: () => ipcRenderer.invoke("studio:update-status"),
  checkForUpdate: () => ipcRenderer.invoke("studio:update-check"),
  installUpdate: () => ipcRenderer.invoke("studio:update-install"),
  onUpdateStatus: callback => {
    if (typeof callback !== "function") return;
    const listener = (_event, state) => callback(state);
    ipcRenderer.on("studio:update-state", listener);
    return () => ipcRenderer.removeListener("studio:update-state", listener);
  }
});
