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
        def capture(label):
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            if folder:=os.getenv("CAPTURE_DIR"):
                page.mouse.move(1,1)
                page.evaluate("scrollTo(0,0)")
                page.screenshot(path=Path(folder)/f"{label}-{width}.jpg",quality=95)
        click("예제로 미리보기")
        page.get_by_label("저장 형식").select_option("png")
        base=get_image()
        capture("desk")
        if width>760:
            click("설정 접기")
            assert not page.locator(".mp-settings").is_visible()
            click("설정 열기")
        else:
            click("작업 설정으로 이동")
            assert page.evaluate("document.activeElement.id")=="mp-properties"
            click("작업으로")
            assert page.evaluate("document.activeElement.id")=="mp-stage"
        click("크게 보기")
        click("확대")
        assert page.locator(".mp-magnify").inner_text()=="125%"
        click("기본 배율로 복원")
        click("닫기")
        click("색 보정")
        page.locator(".mp-tone canvas").wait_for()
        assert not page.locator(".mp-result a").count()
        for key,n in zip(["밝기","대비","채도","색온도"],[6,15,12,18]):
            page.get_by_label(key,exact=True).fill(str(n))
        click("보정 전 보기")
        click("보정 후 보기")
        capture("tone")
        page.get_by_label("채도",exact=True).fill("-100")
        click("적용")
        gray=get_image()
        r,g,b=gray.split()
        assert not ImageChops.difference(r,b).getbbox() and not ImageChops.difference(g,b).getbbox()
        assert ImageChops.difference(base,gray).getbbox()
        click("되돌리기")
        assert not ImageChops.difference(base,get_image()).getbbox()
        click("다시 실행")
        assert not ImageChops.difference(gray,get_image()).getbbox()
        click("색 보정")
        click("보정 초기화")
        click("취소")
        assert not ImageChops.difference(gray,get_image()).getbbox()
        assert not errors,errors
        print(width, "panel, zoom, tone, export, undo, redo, cancel passed")
        page.close()
