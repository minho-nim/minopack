"""Exercise the new direct editing gestures against the built-in examples."""
import os
from pathlib import Path
import fitz
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for width in (400,1400):
        q=browser.new_page(viewport={"width":width,"height":960})
        q.set_default_timeout(9000)
        errors=[]
        q.on("pageerror",lambda e:errors.append(str(e)))
        q.on("request",lambda r:errors.append(r.method) if r.method not in ["GET","HEAD"] else None)
        link=q.locator(".mp-result a").first
        def button(n):return q.get_by_role("button",name=n,exact=True)
        def click(n):button(n).click()
        def sample(mode):
            q.goto(os.environ["BASE_URL"]+"#/tools/"+mode)
            click("예제로 미리보기")
            link.wait_for()
        def export():
            with q.expect_download() as result:link.click()
            return fitz.open(stream=result.value.path().read_bytes(),filetype="pdf")
        def shot(name):
            q.mouse.move(0,0)
            q.evaluate("scrollTo(0,0)")
            q.wait_for_timeout(300)
            assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
            if folder:=os.getenv("CAPTURE_DIR"):q.screenshot(path=Path(folder)/f"{name}{width}.jpg",quality=94)
        sample("image")
        click("레이어")
        c=q.locator(".ly canvas")
        c.wait_for()
        click("사각형")
        click("텍스트")
        q.get_by_label("텍스트 내용").fill("여름")
        q.wait_for_timeout(250)
        box=c.bounding_box()
        x,y=box["x"]+box["width"]/2,box["y"]+box["height"]/2
        q.mouse.move(x+box["width"]*.13,y)
        q.mouse.down()
        q.mouse.move(x+box["width"]*.36,y+box["height"]*.27,steps=12)
        q.mouse.up()
        assert "사각형" in q.locator(".ly-name[aria-pressed=true]").inner_text()
        q.mouse.dblclick(x,y)
        assert q.get_by_label("텍스트 내용").evaluate("e=>document.activeElement===e")
        q.keyboard.insert_text("한강의 여름")
        shot("image")
        print(width,"canvas pick and text OK")
        sample("split")
        click("여러 쪽 선택")
        click("1쪽")
        click("3쪽")
        shot("pdf")
        click("선택 회전")
        rotations=[page.rotation for page in export()]
        assert rotations==[90,0,90],rotations
        click("선택 삭제")
        assert len(export())==1
        click("되돌리기")
        assert len(export())==3
        click("여러 쪽 선택")
        click("전체 선택")
        assert button("선택 삭제").is_disabled()
        click("선택 끝내기")
        click("1쪽")
        button("3쪽").click(modifiers=["Shift"])
        assert q.locator('.mp-thumbs [aria-pressed="true"]').count()==3
        button("2쪽").click(modifiers=["Control"])
        assert q.locator('.mp-thumbs [aria-pressed="true"]').count()==2
        print(width,"PDF batch OK")
        sample("xlsx-to-pdf")
        click("셀로 범위 선택")
        click("A1")
        q.keyboard.press("Shift+ArrowRight")
        q.keyboard.press("Shift+ArrowDown")
        assert q.locator(".mp-cells [aria-pressed=true]").count()==4
        q.keyboard.press("Escape")
        button("A1").drag_to(button("C3"))
        assert q.locator(".mp-cells [aria-pressed=true]").count()==9
        shot("grid")
        click("범위 적용")
        q.locator(".print-detail").wait_for()
        assert "A1:C3" in q.locator(".print-detail").inner_text()
        q.get_by_label("용지 방향").select_option("landscape")
        q.get_by_text("A4 가로",exact=False).first.wait_for()
        page=export()[0]
        assert page.rect.width>page.rect.height
        shot("print")
        assert not errors,errors
        print(width,"Excel print selection OK")
        q.close()
