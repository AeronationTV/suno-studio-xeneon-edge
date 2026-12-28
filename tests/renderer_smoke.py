"""Optional real-browser renderer checks, no remote site requests/native Electron IPC.

Install Python Playwright + Chromium or provide CHROMIUM_PATH. Guest website
views are empty placeholders here; this test checks the local app layout only.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    options={"headless":True}
    if os.environ.get("CHROMIUM_PATH"): options["executable_path"]=os.environ["CHROMIUM_PATH"]
    browser=pw.chromium.launch(**options)
    page=browser.new_page(viewport={"width":2560,"height":720},has_touch=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("dialog",lambda d:d.accept())
    page.add_init_script("""window.testClipboard=''; window.studioBridge={
        copyText:async v=>{window.testClipboard=v;return true},
        readClipboard:async()=>window.testClipboard,
        openExternal:async()=>true,toggleFullscreen:()=>{},openTouchKeyboard:()=>{},
        chatState:async()=>({ok:true,session:{status:'connected',sharing:true,profileId:'mock',identity:{email:'test@example.test'}},profiles:[],models:[{slug:'mock',displayName:'Test model'}]}),
        chatGenerate:async()=>({ok:true,text:'Pulsing analog synths and spacious drums.'}),chatClear:async()=>true,chatCancel:()=>{}
    };""")
    page.goto((root/"src/index.html").as_uri())
    page.locator("#title").fill("Midnight Signal")
    page.locator("#tabStyle").click()
    page.locator("#style").fill("Cinematic synthwave, punchy drums")
    page.locator("#lyricsBrief").click()
    assert "Midnight Signal" in page.locator("#chatPrompt").input_value()
    page.locator("#instrumentalBrief").click()
    assert "instrumental-only" in page.locator("#chatPrompt").input_value()
    page.locator("#chatSend").click()
    page.locator("#importInstrumental").click()
    assert page.locator("#style").input_value()=="Pulsing analog synths and spacious drums."
    assert page.locator("#instrumental").is_checked()
    page.locator("#tabLyrics").click()
    page.evaluate("window.testClipboard = '[Verse 1]\\nI follow the midnight signal.'")
    page.locator("#pasteLyrics").click()
    assert "midnight signal" in page.locator("#lyrics").input_value()
    assert not page.locator("#instrumental").is_checked()
    page.locator("#saveDraft").click()
    page.locator("#tabDrafts").click()
    assert page.locator("#draftList .draft-item").count()==1
    page.locator("#textLarger").click()
    assert page.locator("#textReset").inner_text()=="22 px"
    assert page.locator("#chatView").count()==0
    assert page.locator("#chatAccount").is_visible()
    page.locator("#chatAccount").click()
    assert page.locator("#chatAccountDialog").is_visible()
    page.locator("#chatAccountDone").click()
    assert page.locator("#sunoZoomReset").inner_text()=="120%"
    page.locator("#layoutChat").click()
    assert not page.locator(".suno-panel").is_visible()
    assert page.locator(".chat-panel").is_visible()
    page.locator("#layoutAll").click()
    for w,h in [(2560,720),(1707,480),(1280,720),(1024,600),(800,480)]:
        page.set_viewport_size({"width":w,"height":h})
        for button,pane in [("layoutCompose",".studio"),("layoutSuno",".suno-panel"),("layoutChat",".chat-panel")]:
            page.locator("#"+button).click()
            box=page.locator(pane).bounding_box()
            assert box["width"]>=w-24 and box["height"]>=220,(w,h,pane,box)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.locator("#layoutAll").click()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.set_viewport_size({"width":2560,"height":720})
    page.locator("#openTheme").click()
    assert page.locator("#themeDialog").is_visible()
    page.locator("#colorHex").fill("#00FF99")
    page.locator("#colorHex").press("Enter")
    assert page.evaluate("document.documentElement.style.getPropertyValue('--accent')")=="#00FF99"
    assert page.evaluate("CSS.supports('color', 'hsl(from red h s l)')")
    page.locator("#resetNeon").click()
    assert page.locator("#colorHex").input_value()=="#C46AFF"
    page.locator("#closeTheme").click()
    assert not page.locator("#themeDialog").is_visible()
    assert not errors,errors
    print("PASS: touch renderer interactions, focused panel widths across 5 viewports, native writing UI, zoom UI, and theme editor.")
    browser.close()
