# AeroNation Studio — XENEON EDGE Edition (v1.8)

A Windows 11 Electron desktop shell designed for the Corsair XENEON EDGE touchscreen. Formerly Suno Studio; the new cyan-magenta music-note icon appears in the app, installer, and Windows shortcuts. The existing app ID, repository, executable filename, and local profile are retained internally so updates and saved settings remain compatible.

## Publish the repository and enable app updates

1. Extract this project into its own Windows folder (not inside an unrelated Git repository).
2. Double-click **SETUP_GITHUB.bat**. It checks Git and GitHub CLI, offers to install them from Windows Package Manager if missing, and signs you in to GitHub in your normal browser. Choose the Google sign-in already associated with your GitHub account. The script never reads your Google password or session tokens.
3. Verify the account and confirm public publication. The script creates or connects to an empty public repository named **suno-studio-xeneon-edge**, commits the selected source files and pushes the initial release tag. It will not overwrite an unrelated or nonempty repository when first attaching.
4. Wait for the Windows build to finish under **Actions**. It publishes the NSIS EXE, blockmap and latest.yml together under **Releases**. The setup launcher opens the Actions page and prints your release link. Download and run the installer once. The older Node.js/source launch does not self-update; keep it until you have verified your account sessions and drafts in the installed build.
If this repository was already published for you, skip setup and download the installer from GitHub Releases. Clone the published repository into a new directory for future source edits rather than pushing an unrelated local history.

5. After installing, open **Theme & updates**. It checks on startup and every 30 minutes while open, downloads newer stable releases, and installs on normal quit. It never interrupts an active session. Use Install & restart if you prefer to install a downloaded update immediately. No GitHub token or ChatGPT token is required on the workstation.

### Publish a new version

After editing the source on the main branch, double-click **PUBLISH_RELEASE.bat**, enter a higher stable version (for example 1.8.1), and confirm. It updates package.json and package-lock.json, runs the tests, commits the app files, pushes main, then pushes the matching v1.8.1 tag. GitHub Actions compiles and publishes the update. The same workflow can be run manually from Actions for the current stable package version. A maintainer can also update .github/release-request.json to the exact new package version on main to queue a release without a local tag push. Use one method per release and do not reuse existing release tags.

The installed app polls its own public repository: installed updates do not need Git or Node.js. Only the person maintaining the source needs those tools. Publishing an ordinary source commit is not an app release; the version number must increase, and the release workflow must succeed. Avoid manually publishing partial releases or replacing installer assets.

The Windows release is unsigned unless you separately configure genuine code signing. Expect normal Windows trust prompts on the first install; do not disable Windows security. Electron Updater validates update hashes, but hashes alone do not prove publisher identity. Secure the GitHub account with MFA and protect the release workflow and tags. Never store account passwords/session tokens in the repository or CI. The GitHub Actions publish job has only repository content write permission; the build job has read permission. ChatGPT and Suno accounts remain independent of GitHub.

The local build script automatically embeds the public update feed if GITHUB_REPOSITORY, STUDIO_GITHUB_REPOSITORY, or a valid GitHub origin identifies your public repository. An unconfigured local source build produces an installer without an update feed.

## What this build does

- Tap **Theme** to personalize the neon color with a touch-operated color wheel, brightness slider, or hex color. The selected accent is saved automatically. Very dark colors are lightened for readable highlights; Reset purple restores the original accent.
- Choose a local background video with the Windows file picker (MP4 or WebM recommended; M4V, MOV and OGV are also selectable, depending on codec support). It loops muted behind the studio panels. Adjust the dimming, switch between filling the panel and fitting the whole video, pause/hide it, or remove it.
- Video selection is stored as a local file path, not copied or uploaded. Keep that video in the same location. Unsupported or missing files display a helpful message and fall back to the black studio. The embedded Suno website retains its own background.

- Introduces a true-black studio workspace with neon-purple highlights, a waveform brand mark, violet gradients for active controls, rounded frames, and high-contrast labels. The app requests a dark system appearance; Suno and the external ChatGPT browser retain their own layouts and theme settings.

- Uses a 20px default composer text size, high-contrast labels, and 52px primary touch targets. Tap A− or A+ to adjust composer text from 16 to 28px.
- The top bar switches between all three panels, Composer, Suno, and ChatGPT. Each individual view expands to fill the app without reloading the websites. At narrow/high-DPI widths it starts in Composer view instead of shrinking the text.
- The composer has Track, Style, Lyrics and Drafts tabs with large fixed Copy style, Copy lyrics and Save draft controls at the bottom.
- Suno starts at 120% website zoom and has 80–180% zoom controls; tap the percentage to reset to 120%. The text-size and Suno-zoom choices are saved on the PC. ChatGPT uses your regular browser’s zoom controls.
- Provides a touchscreen-oriented songwriting workspace for titles, style descriptions, moods, vocal direction, lyrics, instrumental mode and exclusions.
- Includes a Windows touch-keyboard shortcut.
- Adapts the composer for Suno Simple and Custom modes so prompts are prepared in the right format.
- Offers quick style starters, clipboard buttons, and a local draft shelf (up to 30 drafts).
- Loads the official Suno Create page in the center. The right-hand ChatGPT writing panel opens the official ChatGPT website in your Windows default browser instead of an embedded Electron session. This addresses connectivity failures specific to the old embedded ChatGPT browser. Your default browser chooses the active profile and login; Studio does not access its session.
- Provides writing shortcuts that copy a tailored lyrics, instrumental music description, or style-refinement brief based on your composer fields.
- Choose **Write lyrics**, **Instrumental prompt**, or **Refine style** to copy a brief and open ChatGPT. Disable **Open browser after copying** to reuse an already-open tab without opening a new one. Paste and send the brief in ChatGPT, then use its copy control to copy the response. In Studio, tap **Paste lyrics**, **Paste style**, or **Paste instrumental** directly on the right-hand panel (or from Composer). Paste instrumental switches to Custom instrumental mode; Paste lyrics switches to Custom vocal mode. Review and copy the text into Suno before submitting.
- ChatGPT opens as a separate normal browser window or tab, not inside Studio. To use it on the EDGE, exit Studio fullscreen with F11, move the browser to the EDGE using Windows, and arrange the two windows as desired. Windows chooses where the browser opens; Studio cannot guarantee browser positioning, profile selection, or an existing sign-in. No extra API billing is required for this browser workflow.
- Tap the ChatGPT or Suno top-bar button to expand that workspace; tap All panels to restore the three columns. Use F11 or Fullscreen to switch window mode.
- Detects a display with XENEON EDGE in its name or its distinctive 32:9 aspect ratio and starts fullscreen there. If several similar displays are attached, move the window to your preferred one manually.
- Keeps the Suno login session between launches using Electron's persistent browser partition.
- Does not scrape Suno, reverse-engineer private endpoints, store Suno passwords, or use an unofficial generation API.

**Important integration boundary:** this is a companion workstation, not a private Suno API client. Suno's public consumer site is the supported generation surface in this build. The composer prepares/copies content; you submit it in the Suno panel. Your Suno account, plan, and credits apply.

## Upgrade from v1.5 or earlier source editions (without reinstalling Electron)

1. Close AeroNation Studio.
2. Extract this ZIP to a temporary location.
3. Copy the contents of its SunoStudio_XENEON_EDGE folder into your existing Studio project folder, choosing Replace when prompted. Keep the original node_modules folder. This keeps the source location unchanged and preserves the existing saved sessions and drafts.
4. Double-click START_STUDIO.bat.

The launcher uses the existing Electron runtime when the executable and its path.txt are present. If Electron is incomplete, it removes only its project-local package and attempts a fresh download. It does not remove account sessions or saved drafts. You still need Internet access if the runtime must be repaired.

## Install and build on Windows 11

1. Install Node.js LTS from https://nodejs.org/ (choose the Windows x64 installer).
2. Extract this ZIP to a normal folder, for example `C:\SunoStudio`.
3. Open that folder in File Explorer.
4. Double-click `INSTALL_AND_BUILD.bat`.
5. When it finishes, find the installer in `release\`.
6. Run the installer and launch **AeroNation Studio** from the Start Menu.

The build downloads Electron and its packaging dependencies, so an internet connection is required. Windows may show its normal app-installation confirmation. This project does not request administrator privileges.

## Run without creating an installer

After Node.js is installed, double-click START_STUDIO.bat. It checks the runtime and installs or repairs Electron if necessary, then starts the app. Alternatively, open a terminal in this folder and run:

```powershell
npm install
npm start
```

## Put it on the XENEON EDGE

1. In Windows Settings → System → Display, set the XENEON EDGE to **Extend these displays**.
2. Open AeroNation Studio.
3. If the app does not detect the EDGE automatically, drag the window to it and press F11 for fullscreen.
4. The app is designed for the EDGE's wide landscape layout. If Suno or its sign-in provider blocks its embedded browser, open Suno via **Browser ↗**. Browser login does not carry over to the Suno embedded session. ChatGPT always opens in the default browser.

## Permissions and privacy

- No Windows administrator permission is requested by the app.
- The local composer reads or writes the clipboard only when you use its copy, writing-brief, or paste buttons. The site guests have separate sessions and receive no privileged local bridge.
- The embedded Suno site may request its own site permissions. Camera, microphone, geolocation and notifications are not granted by the app.
- Your Suno session is stored in Electron’s persistent local browser profile. ChatGPT uses the default browser’s normal sign-in; Studio neither reads nor migrates its credentials. Older Studio ChatGPT session data is left untouched, but is no longer used. No API key is needed for the website workflow.
- Do not share the app folder with anyone if you want to keep your local session private.
- Uninstalling the app may not remove the persistent browser profile automatically. Clear the app's user data only if you intentionally want to sign out and remove the stored session.

## Notes

This ZIP is a source project and GitHub publishing kit. No compiled installer is included; GitHub Actions will create the installer after initial repository setup. Run npm test for offline renderer logic checks. The optional tests/renderer_smoke.py requires a locally installed Playwright-compatible Chromium browser. The embedded Suno website depends on its own sign-in/browser support. ChatGPT launches through the Windows default browser, not an Electron webview or OpenAI API client. The native Windows browser handoff has not been verified on the physical XENEON EDGE. No prompts are automatically sent and no song-generation credit is spent until you submit in Suno.  It does not claim direct one-click generation, automatic library synchronization, or native API access. Those require a documented Suno-supported app integration/API or a supported automation interface.


## Suno MCP note

Suno's official MCP endpoint is `https://api.suno.com/mcp`. The connected Suno service in ChatGPT can create songs and access the Suno library, but its authorization is separate from this local Windows app. This desktop build uses the official Suno website in its embedded browser; it does not copy ChatGPT's credentials or claim to be an authenticated MCP client. A native MCP client would need its own supported OAuth sign-in flow and should be added only after that flow is verified end-to-end.
