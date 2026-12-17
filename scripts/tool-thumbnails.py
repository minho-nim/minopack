"""Refresh the gallery from the built tools using only bundled examples."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for mode in ["image","merge","split","photos","xlsx-to-pdf","qr","text","ocr","cutout","zip","json","csv","scan"]:
        q=b.new_page(viewport={"width":1400,"height":990},color_scheme="light",device_scale_factor=.6)
        q.goto(os.environ["BASE_URL"]+"#/tools/"+mode)
        q.get_by_text("예제로 미리보기",exact=True).click()
        q.locator(".mp-result a").first.wait_for()
        if mode in ["merge","split","photos","xlsx-to-pdf"]:
            q.locator(".mp-paper canvas").first.wait_for()
        q.mouse.move(1,1)
        q.evaluate("document.fonts.ready")
        q.locator(".mp-work").screenshot(path=Path("public/tools")/(mode+".jpg"),quality=90)
        q.get_by_label("도구 화면 테마").select_option("dark")
        q.locator(".mp-tools[data-dark=true]").wait_for()
        q.locator(".mp-work").screenshot(path=Path("public/tools")/(mode+"-dark.jpg"),quality=90)
        q.close()
    b.close()
