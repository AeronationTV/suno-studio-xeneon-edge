const $ = (id) => document.getElementById(id);
const view = $("sunoView");
const chat = $("chatView");
const workspace = document.querySelector(".workspace");
const SUNO = "https://suno.com/create";
const CHAT = "https://chatgpt.com/";
const notice = $("notice");

function notify(message, ok = false) {
  notice.textContent = message;
  notice.classList.toggle("ok", ok);
}
async function copy(text, label, destination = "Suno") {
  if (!String(text || "").trim()) {
    notify(`Nothing to copy for ${label.toLowerCase()} yet.`);
    return false;
  }
  try {
    if (!await window.studioBridge.copyText(text)) throw new Error("Clipboard unavailable");
    notify(`${label} copied. Paste it into ${destination}.`, true);
    return true;
  } catch (_) { notify("Clipboard unavailable. Try again."); return false; }
}
function styleText() {
  const bits = [$("style").value.trim(), $("mood").value].filter(Boolean);
  if ($("instrumental").checked) bits.push("instrumental, no vocals");
  else if ($("vocals").value) bits.push($("vocals").value);
  return bits.join(", ");
}
function simpleDescription() {
  const bits = [];
  if ($("title").value.trim()) bits.push(`Create a song titled "${$("title").value.trim()}".`);
  const style = styleText();
  if (style) bits.push(style);
  if ($("instrumental").checked && !/instrumental/i.test(style)) bits.push("Instrumental, no vocals.");
  return bits.join(". ");
}
function updateModeUI() {
  const simple = $("mode").value === "Simple";
  $("lyricsField").classList.toggle("hidden", simple);
  $("styleLabel").textContent = simple ? "Song description (Suno writes lyrics)" : "Style of music";
  $("simpleLyricsNote").classList.toggle("hidden", !simple);
  $("switchCustom").classList.toggle("hidden", !simple);
  $("style").placeholder = simple
    ? "Describe the song you want Suno to create, including its sound, story, energy and structure..."
    : "e.g. cinematic alternative rock, driving drums, distorted guitars, soaring male vocals, huge atmospheric chorus";
  $("copyPrompt").textContent = simple ? "Copy song description" : "Copy creation notes";
}
function bundleText() {
  const parts = [];
  if ($("title").value.trim()) parts.push(`TITLE: ${$("title").value.trim()}`);
  parts.push(`MODE: ${$("mode").value}`);
  parts.push(`STYLE: ${styleText() || "(add a style description)"}`);
  if ($("mode").value === "Custom" && !$("instrumental").checked && $("lyrics").value.trim()) parts.push(`LYRICS:\n${$("lyrics").value.trim()}`);
  if ($("mode").value === "Simple") parts.push(`DESCRIPTION: ${simpleDescription()}`);
  if ($("exclude").checked && $("excludeText").value.trim()) parts.push(`EXCLUDE: ${$("excludeText").value.trim()}`);
  return parts.join("\n\n");
}

$("copyStyle").addEventListener("click", () => copy(styleText(), "Style"));
$("copyLyrics").addEventListener("click", () => {
  if ($("instrumental").checked || $("mode").value === "Simple") { notify("Choose Custom vocal mode to copy lyrics."); return; }
  return copy($("lyrics").value, "Lyrics");
});
$("copyBundle").addEventListener("click", () => copy(bundleText(), "Creation notes"));
$("copyPrompt").addEventListener("click", () => {
  if ($("mode").value === "Simple") copy(simpleDescription(), "Suno description");
  else copy(bundleText(), "Custom creation notes");
});
$("mode").addEventListener("change", updateModeUI);
$("touchKeyboard").addEventListener("click", () => {
  window.studioBridge.openTouchKeyboard();
  if (activeLayout === "suno") sunoMessage("Windows touch keyboard requested.", true);
  else if (activeLayout === "chat") writingMessage("Windows touch keyboard requested.", true);
  else notify("Windows touch keyboard requested.", true);
});
updateModeUI();
$("instrumental").addEventListener("change", (e) => {
  if (e.target.checked) $("vocals").value = "Instrumental";
  else if ($("vocals").value === "Instrumental") $("vocals").value = "";
});
$("vocals").addEventListener("change", () => { $("instrumental").checked = $("vocals").value === "Instrumental"; });
$("exclude").addEventListener("change", (e) => $("excludeWrap").classList.toggle("hidden", !e.target.checked));
$("styleChips").addEventListener("click", (e) => {
  if (!e.target.classList.contains("chip")) return;
  const value = e.target.textContent;
  const current = $("style").value.trim();
  $("style").value = current ? `${current}, ${value.toLowerCase()}` : value.toLowerCase();
  notify(`${value} added to your style description.`, true);
});
function sunoMessage(text, ok = false) {
  $("sunoMessage").textContent = text;
  $("sunoMessage").classList.toggle("ok", ok);
}
function openSite(url, status = notify) {
  window.studioBridge.openExternal(url).then(ok => {
    if (!ok) status("Could not open your browser.");
  }).catch(() => status("Could not open your browser."));
}
function reloadGuest(guest, url, fallback, status) {
  fallback.classList.add("hidden");
  status.textContent = "Loading…"; status.className = "load-status";
  try { guest.reload(); } catch (_) { guest.src = url; }
}
function bindGuest(guest, fallback, status) {
  const setStatus = (message, extra = "") => {
    status.textContent = message; status.className = "load-status " + extra;
  };
  guest.addEventListener("did-start-loading", () => {
    setStatus("Loading…"); fallback.classList.add("hidden");
  });
  guest.addEventListener("did-finish-load", () => {
    if (!fallback.classList.contains("hidden")) return;
    setStatus("Page loaded", "ready");
  });
  guest.addEventListener("did-fail-load", e => {
    if (e.errorCode === -3 || e.isMainFrame === false) return;
    setStatus("Page unavailable", "failed"); fallback.classList.remove("hidden");
  });
  guest.addEventListener("render-process-gone", () => {
    setStatus("Page unavailable", "failed"); fallback.classList.remove("hidden");
  });
}
bindGuest(view, $("webFallback"), $("sunoStatus"));
bindGuest(chat, $("chatFallback"), $("chatStatus"));
$("openSuno").onclick = $("fallbackOpen").onclick = () => openSite(SUNO, sunoMessage);
$("homeSuno").onclick = () => { view.src = SUNO; $("webFallback").classList.add("hidden"); };
$("reloadSuno").onclick = () => reloadGuest(view, SUNO, $("webFallback"), $("sunoStatus"));
$("fullscreen").onclick = () => window.studioBridge.toggleFullscreen();
function pasteGuest(guest, report) {
  try {
    guest.focus();
    guest.paste();
    report("Paste requested. Check the focused field before submitting.", true);
  } catch (_) { report("Page not ready to paste. Select its text field and try again."); }
}
$("pasteSuno").onclick = () => pasteGuest(view, sunoMessage);

function writingMessage(text, ok = false) {
  $("writingStatus").textContent = text;
  $("writingStatus").classList.toggle("ok", ok);
}
$("pasteChat").onclick = () => pasteGuest(chat, writingMessage);
$("openChat").onclick = $("fallbackChat").onclick = () => openSite(CHAT, writingMessage);
$("refreshChat").onclick = $("retryChat").onclick = () => reloadGuest(chat, CHAT, $("chatFallback"), $("chatStatus"));

// Keep websites mounted when switching views; no sign-out or reload per tap.
const layoutButtons = {all: "layoutAll", compose: "layoutCompose", suno: "layoutSuno", chat: "layoutChat"};
let activeLayout = "all";
function setLayout(layout) {
  if (!Object.hasOwn(layoutButtons, layout)) return;
  activeLayout = layout;
  workspace.setAttribute("data-layout", layout);
  Object.entries(layoutButtons).forEach(([key, id]) => $(id).setAttribute("aria-pressed", String(key === layout)));
}
Object.entries(layoutButtons).forEach(([layout, id]) => $(id).onclick = () => setLayout(layout));
// On a high-DPI or narrow window, don't shrink the three panels until illegible.
setLayout(window.innerWidth >= 1610 ? "all" : "compose");

const sections = {track:["tabTrack","sectionTrack"], style:["tabStyle","sectionStyle"], lyrics:["tabLyrics","sectionLyrics"], drafts:["tabDrafts","sectionDrafts"]};
function showSection(section) {
  if (!Object.hasOwn(sections, section)) return;
  for (const [key, [tab, page]] of Object.entries(sections)) {
    $(tab).setAttribute("aria-pressed", String(key === section));
    $(page).classList.toggle("hidden", key !== section);
  }
  $("composeBody").scrollTop = 0;
}
for (const [key,[tab]] of Object.entries(sections)) $(tab).onclick = () => showSection(key);
$("nextStyle").onclick = () => showSection("style");
$("switchCustom").onclick = () => {
  $("mode").value = "Custom";
  updateModeUI();
  $("lyrics").focus();
};
showSection("track");

function readNumber(key, fallback, minimum, maximum) {
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return fallback;
    const value = Number(stored);
    return Number.isFinite(value) ? Math.min(maximum, Math.max(minimum,value)) : fallback;
  } catch (_) { return fallback; }
}
function rememberNumber(key, value) { try { localStorage.setItem(key, String(value)); } catch (_) {} }

let textSize = readNumber("sunoComposerText",20,16,28);
function updateTextSize(value) {
  textSize = Math.min(28, Math.max(16,value));
  document.documentElement.style.setProperty("--compose-text", textSize + "px");
  $("textReset").textContent = textSize + " px";
  $("textSmaller").disabled = textSize <= 16;
  $("textLarger").disabled = textSize >= 28;
  rememberNumber("sunoComposerText",textSize);
}
$("textSmaller").onclick = () => updateTextSize(textSize - 2);
$("textLarger").onclick = () => updateTextSize(textSize + 2);
$("textReset").onclick = () => updateTextSize(20);
updateTextSize(textSize);

function setupZoom(guest, prefix) {
  const key = prefix + "StudioZoom";
  let percent = readNumber(key,120,80,180);
  const minus = $(prefix + "ZoomOut"), plus = $(prefix + "ZoomIn"), reset = $(prefix + "ZoomReset");
  function apply() {
    // During initial attachment the webview API is not ready yet.
    // DOM-ready below reapplies the requested choice after each navigation.
    try { guest.setZoomFactor(percent / 100); } catch (_) {}
  }
  function update(value) {
    percent = Math.min(180, Math.max(80,value));
    reset.textContent = percent + "%";
    minus.disabled = percent <= 80;
    plus.disabled = percent >= 180;
    rememberNumber(key,percent);
    apply();
  }
  minus.onclick = () => update(percent - 10);
  plus.onclick = () => update(percent + 10);
  reset.onclick = () => update(120);
  guest.addEventListener("dom-ready",apply);
  update(percent);
}
setupZoom(view,"suno");
setupZoom(chat,"chat");
$("copyChatSelection").onclick = () => {
  try {
    chat.focus(); chat.copy();
    writingMessage("Copy requested. Select the response text first, or use ChatGPT’s copy button.",true);
  } catch (_) { writingMessage("ChatGPT is not ready. Try again."); }
};

function briefContext(kind) {
  let context = [];
  const title = $("title").value.trim();
  const style = kind === "instrumental"
    ? [$("style").value.trim(), $("mood").value].filter(Boolean).join(", ")
    : styleText();
  if (title) context.push(`Working title: ${title}`);
  if (style) context.push(`Creative direction: ${style}`);
  if ($("exclude").checked && $("excludeText").value.trim()) context.push(`Avoid: ${$("excludeText").value.trim()}`);
  return context.length ? "\n\nMy notes:\n" + context.join("\n") : "\n\nAsk me for the creative details you need if I have not provided them.";
}
function makeBrief(kind) {
  let instruction;
  if (kind === "lyrics") {
    instruction = "Help me write fully original song lyrics for Suno. Use the creative direction below. Build a memorable chorus, a coherent story and singable verses; include section markers such as [Verse 1], [Chorus] and [Bridge]. Return the lyrics only, without commentary. Do not quote or recreate an existing song.";
    if ($("lyrics").value.trim()) instruction += "\n\nMy existing draft (revise this while retaining my intended theme):\n" + $("lyrics").value.trim();
  } else if (kind === "instrumental") {
    instruction = "Write an original instrumental-only music production description for Suno. Describe genre fusion, tempo, rhythmic feel, instrumentation, bass and percussion, arrangement, sound design, dynamics and mix. Do not write lyrics or request vocals; do not imitate specific existing songs. Return one concise, copy-ready style prompt, at most 1000 characters, with no headings or commentary.";
  } else {
    instruction = "Refine my music production idea into one concise, original Suno style prompt of at most 1000 characters. Keep my creative intent and specify genre, rhythm, instrumentation, vocal direction if applicable, arrangement, sonic texture and mix. Do not include lyrics, artist names or commentary. Avoid recreating any existing song.";
  }
  return instruction + briefContext(kind);
}
async function copyBrief(kind) {
  try {
    if (!await window.studioBridge.copyText(makeBrief(kind))) throw new Error("Clipboard unavailable");
    writingMessage("Brief copied. Tap ChatGPT’s message box, then tap Paste and send. Copy the response when ready.", true);
  } catch (_) { writingMessage("Clipboard unavailable. Try again."); }
}
$("lyricsBrief").onclick = () => copyBrief("lyrics");
$("instrumentalBrief").onclick = () => copyBrief("instrumental");
$("polishBrief").onclick = () => copyBrief("style");

async function pasteResult(kind) {
  const field = kind === "lyrics" ? $("lyrics") : $("style");
  try {
    const result = (await window.studioBridge.readClipboard()).trim();
    if (!result) { notify("Clipboard is empty. Copy a ChatGPT response first."); return; }
    if (field.value.trim() && !window.confirm("Replace the current " + (kind === "lyrics" ? "lyrics" : "style text") + " with the copied response?")) return;
    if (kind === "lyrics" || kind === "instrumental") {
      $("mode").value = "Custom";
      $("instrumental").checked = kind === "instrumental";
      $("instrumental").dispatchEvent(new Event("change"));
      updateModeUI();
    }
    field.value = result;
    showSection(kind === "lyrics" ? "lyrics" : "style");
    field.focus();
    notify(kind === "lyrics" ? "Lyrics pasted. Review them before creating." : kind === "instrumental" ? "Instrumental description pasted. Choose Instrumental in Suno too." : "Style pasted. Review it before creating.", true);
  } catch (_) { notify("Could not read the clipboard."); }
}
$("pasteLyrics").onclick = () => pasteResult("lyrics");
$("pasteStyle").onclick = () => pasteResult("style");
$("pasteInstrumental").onclick = () => pasteResult("instrumental");

function readDrafts() {
  try { return JSON.parse(localStorage.getItem("sunoStudioDrafts") || "[]"); }
  catch (_) { return []; }
}
function renderDrafts() {
  const list = $("draftList");
  const drafts = readDrafts();
  list.innerHTML = "";
  if (!drafts.length) {
    const empty = document.createElement("span");
    empty.className = "empty-drafts";
    empty.textContent = "No saved drafts yet.";
    list.appendChild(empty);
    return;
  }
  drafts.forEach((draft, index) => {
    const button = document.createElement("button");
    button.className = "draft-item";
    button.textContent = draft.title || `Untitled draft ${index + 1}`;
    button.title = "Tap to load this draft";
    button.addEventListener("click", () => {
      $("title").value = draft.title || "";
      $("mode").value = draft.mode || "Custom";
      $("style").value = draft.style || "";
      $("mood").value = draft.mood || "";
      $("vocals").value = draft.vocals || "";
      $("lyrics").value = draft.lyrics || "";
      $("instrumental").checked = !!draft.instrumental;
      $("exclude").checked = !!draft.exclude;
      $("excludeWrap").classList.toggle("hidden", !draft.exclude);
      $("excludeText").value = draft.excludeText || "";
      updateModeUI();
      showSection("track");
      notify("Draft loaded into the composer.", true);
    });
    list.appendChild(button);
  });
}
$("saveDraft").addEventListener("click", () => {
  const draft = {
    title: $("title").value.trim(),
    mode: $("mode").value,
    style: $("style").value,
    mood: $("mood").value,
    vocals: $("vocals").value,
    lyrics: $("lyrics").value,
    instrumental: $("instrumental").checked,
    exclude: $("exclude").checked,
    excludeText: $("excludeText").value
  };
  if (!draft.title && !draft.style && !draft.lyrics) {
    notify("Add a title, style, or lyrics before saving a draft.");
    return;
  }
  const drafts = readDrafts();
  drafts.unshift(draft);
  localStorage.setItem("sunoStudioDrafts", JSON.stringify(drafts.slice(0, 30)));
  renderDrafts();
  notify("Draft saved locally on this PC.", true);
});
renderDrafts();
