"""Exercise every built-in sample without sending any files."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
base=os.environ["BASE_URL"]
art=os.getenv("CAPTURE_DIR")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    q=b.new_page()
    errors=[]
    q.on("pageerror",lambda e:errors.append(str(e)))
    q.set_default_timeout(30000)
    for width in [400,1400]:
        q.set_viewport_size({"width":width,"height":900})
        q.goto(base+"#/tools")
        q.locator(".mp-gallery a").first.wait_for()
        def style(locator):
            return locator.evaluate("""el=>{const s=getComputedStyle(el);
                return [s.backgroundColor,s.color,s.borderRadius,s.fontSize,s.height]}""")
        marks = {row.get_attribute('href').split('/')[-1]:(row.inner_text(), style(row.locator(".mp-symbol"))[:2]) for row in q.locator(".mp-gallery a").all()}
        assert len(marks)==9
        primary = None
        for mode in ["image","merge","split","photos","xlsx-to-pdf","qr","text","ocr","cutout","zip","scan"]:
            q.goto(base+"#/tools/"+mode)
            q.locator(".mp-title .mp-symbol").wait_for()
            assert (q.locator(".mp-title h1").inner_text(),style(q.locator(".mp-title .mp-symbol"))[:2])==marks["split" if mode in ("merge","photos") else mode]
            assert q.locator(".mp-title .mp-pin").bounding_box()["width"]>=44
            q.get_by_text("예제로 미리보기",exact=True).click()
            q.locator(".mp-result a").first.wait_for()
            download=style(q.locator(".mp-downloads a").first)
            if primary is None: primary=download
            assert primary==download,(mode,download,primary)
            if mode in ["merge","split","photos","xlsx-to-pdf"]:
                q.locator(".mp-paper canvas").first.wait_for()
            elif mode in ["image","qr"]:
                q.wait_for_function("Array.from(document.images).every(i=>i.complete && i.naturalWidth)")
            assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
            if art:q.screenshot(path=Path(art)/f"{mode}-{width}.jpg",quality=94,full_page=True)
            if mode=="image":
                assert q.get_by_role('button',name='나란히',exact=True).count()==0
                q.get_by_role('button',name='비교',exact=True).click()
                q.locator('.mp-wipe').wait_for()
                q.get_by_role('button',name='결과',exact=True).click()
                assert q.locator('.mp-compare figure:visible').count()==1
            if mode=="merge":q.get_by_label("다음 페이지").click()
            q.get_by_text("크게 보기",exact=True).click()
            q.locator(".mp-expanded[open]").wait_for()
            if mode=="merge":assert "2 / 4" in q.locator(".mp-expanded").inner_text()
            q.keyboard.press("Escape")
            q.locator(".mp-expanded[open]").wait_for(state="hidden")
            q.get_by_label("작업 메뉴").first.click();q.get_by_text("작업 비우기",exact=True).click()
            q.get_by_text("예제로 미리보기",exact=True).wait_for()
            q.locator(".mp-result a").first.wait_for(state="detached")
            print(width,mode,"OK")
    assert not errors,errors
    b.close()
