"""Exercise local vision tools and the session-only workspace on a built app."""
import os
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

base = os.environ["BASE_URL"]
art = os.getenv("CAPTURE_DIR")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    q = b.new_page(viewport={"width":400,"height":844})
    q.set_default_timeout(30000)
    errors = []
    q.on("pageerror", lambda e: errors.append(str(e)))
    q.route("**/api.open-meteo.com/**", lambda r:r.abort())
    q.goto(base+"#/tools")

    q.wait_for_function("navigator.serviceWorker.controller !== null")
    requests = []
    q.context.on("request", lambda r:requests.append((r.method,r.url)))

    def btn(name):
        return q.get_by_role("button", name=name, exact=True)
    def home():
        q.locator(".mp-home-link").click()
        q.locator(".mp-gallery").wait_for()
    def shot(name):
        assert q.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if art:
            q.screenshot(path=Path(art)/(name+".jpg"),quality=94,full_page=True)
    def pick(mode):
        q.locator(".mp-gallery a[href$='/"+mode+"']").click()
    def download():
        with q.expect_download() as d:
            q.locator(".mp-result a").first.click()
        return d.value.path()

    btn("배경 제거 내 앱에 담기").click()
    btn("배경 제거 내 앱에서 빼기").wait_for()
    q.reload()
    btn("배경 제거 내 앱에서 빼기").click()
    btn("배경 제거 내 앱에 담기").wait_for()
    assert not any("/engines/" in url for _,url in requests)
    print("pin, reload, unpin and lazy engines OK")

    pick("ocr")
    btn("예제로 미리보기").click()
    q.locator(".mp-result a").wait_for()
    recognized = download().read_text()
    assert "한강" in recognized and "10:30" in recognized and "Seoul" in recognized,recognized
    shot("reading")
    btn("텍스트 정리로 보내기").click()
    source = q.get_by_label("원문",exact=True)
    assert source.input_value()==recognized
    source.fill("private-work-135  Seoul")
    btn("QR로 만들기 →").click()
    assert q.locator("textarea").input_value()=="private-work-135 Seoul"
    q.locator(".mp-result a").first.wait_for()
    home()
    shot("resume")
    q.locator(".mp-return").get_by_role("button",name="텍스트 정리").click()
    assert source.input_value()=="private-work-135  Seoul"
    home()
    q.once("dialog",lambda d:d.accept())
    btn("작업 비우기").click()
    q.locator(".mp-return-title").wait_for(state="detached")
    print("OCR to text to QR, draft and clear OK")

    pick("cutout")
    btn("예제로 미리보기").click()
    image=Image.open(download()).convert("RGBA")
    assert image.getpixel((0,0))[3] < 15 and image.getpixel((500,330))[3]>240
    shot("mask")
    btn("이미지 편집으로 보내기").click()
    q.locator(".mp-result a").first.wait_for()
    btn("선택한 사진 글자 추출").wait_for()
    assert Image.open(download()).convert("RGBA").getpixel((0,0))[3]<15
    btn("사진 회전").click()
    q.locator(".mp-result a").first.wait_for()
    rotated=Image.open(download()).size
    home()
    q.locator(".mp-return").get_by_role("button",name="이미지 편집·압축").click()
    assert Image.open(download()).size==rotated
    assert "private-work-135" not in q.evaluate("JSON.stringify(localStorage)+JSON.stringify(sessionStorage)")
    print("cutout transparency, handoff and rotation resume OK")
    q.context.set_offline(True)
    q.reload()
    home()
    assert q.locator(".mp-return-title").count()==0
    q.set_viewport_size({"width":1400,"height":900})
    for mode in ["cutout","ocr"]:
        pick(mode)
        btn("예제로 미리보기").click()
        q.locator(".mp-result a").first.wait_for()
        shot(mode+"-desktop")
        home()
    assert not errors,errors
    assert not [(method,url) for method,url in requests if url.startswith('http') and (method!='GET' or not url.startswith(base) or "private-work" in url)]
    print("offline OCR and cutout, privacy OK")
    b.close()
