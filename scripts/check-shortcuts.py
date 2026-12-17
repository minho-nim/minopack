"""Run on a built app with local examples only."""
import os
from pathlib import Path
from PIL import Image
import fitz
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (400,1400):
        q=browser.new_page(viewport=dict(width=width,height=980))
        q.set_default_timeout(30000)
        errors=[]
        q.on("pageerror",lambda e:errors.append(str(e)))
        q.on("request",lambda r:errors.append(r.url) if r.method not in ["GET","HEAD"] else None)
        def click(name):q.get_by_role("button",name=name,exact=True).click()
        link=q.locator(".mp-primary a")
        def sample(mode):
            q.goto(os.environ["BASE_URL"]+"#/tools/"+mode)
            click("예제로 미리보기")
            link.wait_for()
        def download():
            with q.expect_download() as d:link.click()
            return d.value.path()
        def drag(selector,x,y,u,v):
            c=q.locator(selector)
            c.scroll_into_view_if_needed()
            box=c.bounding_box()
            def move(a,b,n):q.mouse.move(box['x']+box['width']*a,box['y']+box['height']*b,steps=n)
            move(x,y,1)
            q.mouse.down()
            move(u,v,10)
            q.mouse.up()
        def shot(name):
            q.mouse.move(1,1)
            q.evaluate('scrollTo(0,0)')
            q.wait_for_timeout(220)
            assert q.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
            if folder:=os.getenv("CAPTURE_DIR"):q.screenshot(path=Path(folder)/f"{name}{width}.jpg",quality=95)
        import zipfile
        q.goto(os.environ["BASE_URL"]+"#/tools")
        q.locator('.conversion-options summary').click()
        q.locator('.mp-convert a').first.wait_for()
        shot('tools')
        sample("pdf-images")
        with zipfile.ZipFile(download()) as z:
            assert len(z.namelist())==3 and all(n.endswith('.png') for n in z.namelist())
        print(width,"PDF to PNG OK")
        q.goto(os.environ["BASE_URL"]+"#/tools/heic-jpg")
        if source:=os.getenv("HEIC_SAMPLE"):
            q.locator(".mp-drop input").set_input_files(source)
            link.wait_for()
            assert Image.open(download()).format=="JPEG"
        q.goto(os.environ["BASE_URL"]+"#/tools/batch")
        q.locator(".mp-drop input").set_input_files(["public/tools/ocr.jpg","public/tools/image.jpg"])
        link.wait_for()
        with zipfile.ZipFile(download()) as z:assert len(z.namelist())==2
        q.locator(".mp-preview small").first.click(button="right")
        q.locator(".mp-quick:popover-open").wait_for(timeout=3000)
        q.keyboard.press("Escape")
        q.locator("#mp-stage").dispatch_event('pointerdown',dict(pointerType='touch',clientX=60,clientY=200))
        q.locator(".mp-quick:popover-open").wait_for(timeout=3000)
        q.keyboard.press("Escape")
        q.keyboard.press("Shift+F10")
        q.locator(".mp-quick:popover-open").wait_for(timeout=3000)
        shot("menu")
        q.keyboard.press("Escape")
        with q.expect_download():q.keyboard.press("Control+s")
        print(width,"batch and shortcuts OK")
        sample("xlsx-to-pdf")
        click("셀로 범위 선택")
        q.get_by_label("열 너비",exact=True).press("ArrowRight")
        click("4행 앞 페이지 나누기")
        shot("excel")
        click("출력 미리보기")
        assert len(fitz.open(stream=download().read_bytes(),filetype="pdf"))==2
        print(width,"manual print break OK")
        sample("split")
        click("서명·필기")
        pen='.pen-paper canvas+canvas'
        q.locator(pen).wait_for()
        drag(pen,.1,.21,.35,.24)
        click("이 쪽 서명 보관")
        click("다음 페이지")
        q.locator(pen).wait_for()
        click("서명 붙여넣기")
        click("필기 확대")
        drag(pen,.3,.23,.52,.28)
        shot("signature")
        doc=fitz.open(stream=download().read_bytes(),filetype="pdf")
        assert len(doc[1].get_images())>len(doc[2].get_images())
        print(width,"signature OK")
        sample("image")
        click("레이어")
        click("사각형")
        click("텍스트")
        c=".ly canvas"
        q.wait_for_timeout(300)
        drag(c,.63,.5,.77,.72)
        q.keyboard.down("Shift")
        drag(c,.5,.5,.5,.5)
        q.keyboard.up("Shift")
        assert q.locator('.ly-row input:checked').count()==2
        drag(c,.77,.72,.70,.61)
        shot('multi')
        assert q.locator('.ly-row input:checked').count()==2
        assert not errors,errors
        print(width,"multi OK")
        sample("cutout")
        before=download().read_bytes()
        q.get_by_text("머리카락·잔털 보정",exact=True).click()
        assert before!=download().read_bytes()
        q.locator('label').filter(has_text="경계 부드럽게").locator("input").press("ArrowRight")
        assert Image.open(download()).mode=="RGBA"
        print(width,"refined mask OK")
        assert not errors,errors
        q.close()
