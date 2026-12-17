"""Verify the editor controls and decoded output in a local Chromium session."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops

with sync_playwright() as play:
    browser = play.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width, height in [(400,844),(1400,950)]:
        page = browser.new_page(viewport=dict(width=width,height=height))
        page.set_default_timeout(10000)
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.goto(os.environ["BASE_URL"]+"#/tools/image")
        def click(name):
            page.get_by_role("button",name=name,exact=True).click()
        def get_image():
            with page.expect_download() as download:
                page.locator(".mp-result a").first.click()
            return Image.open(download.value.path()).convert("RGB")
        page.on("request",lambda r:errors.append(r.url) if r.method not in ["GET","HEAD"] else None)
        def start():
            click("예제로 미리보기")
            page.get_by_label("저장 형식").select_option("png")
            base=get_image()
            click("색 보정")
            page.locator(".filter-strip img").last.wait_for()
            return base
        base=start()
        canvas=page.locator(".mp-tone canvas")
        def pixels():
            page.wait_for_timeout(120)
            return canvas.evaluate("e=>e.toDataURL()")
        original=pixels()
        click("노을")
        assert original!=pixels()
        level=page.get_by_label("필터 강도")
        level.fill("0")
        assert original==pixels()
        level.fill("85")
        edited=pixels()
        click("분할 비교")
        page.get_by_label("비교 경계").fill("0")
        assert edited==pixels()
        page.get_by_label("비교 경계").fill("100")
        assert original==pixels()
        page.get_by_label("비교 경계").fill("44")
        assert pixels() not in (edited,original)
        page.get_by_label("필터 이름").fill("겨울 오후")
        page.locator(".filter-save button").click()
        page.locator(".filter-saved").wait_for()
        page.mouse.move(1,1)
        page.evaluate("scrollTo(0,0)")
        page.wait_for_timeout(200)
        if folder:=os.getenv("CAPTURE_DIR"):
            page.screenshot(path=Path(folder)/f"filter{width}.jpg",quality=94,full_page=True)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        click("적용")
        result=get_image()
        assert ImageChops.difference(base,result).getbbox()
        page.reload()
        start()
        page.locator(".filter-saved button").first.click()
        assert level.input_value()=="85" and edited==pixels()
        page.once("dialog",lambda d:d.accept())
        click("겨울 오후 필터 삭제")
        assert not page.locator(".filter-saved").count()
        click("적용")
        assert not ImageChops.difference(get_image(),result).getbbox()
        assert not errors,errors
        print(width,"preview, split, strength, reload, delete, PNG OK")
        page.close()
