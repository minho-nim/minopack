"""Exercise the six companion editors with local examples in Chromium."""
import os
from pathlib import Path

import fitz
from PIL import Image
from playwright.sync_api import sync_playwright

base = os.environ["BASE_URL"]
art = os.getenv("CAPTURE_DIR")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    q = browser.new_page(viewport={"width": 400, "height": 844})
    errors = []
    q.on("pageerror", lambda e: errors.append(str(e)))
    q.set_default_timeout(10000)
    link = q.locator(".mp-result a").first

    def click(name):
        q.get_by_role("button", name=name, exact=True).click()

    def sample(mode):
        q.goto(base + "#/tools/" + mode)
        click("예제로 미리보기")
        link.wait_for()

    def download():
        with q.expect_download() as result:
            link.click()
        return result.value.path()

    def pdf():
        return fitz.open(stream=download().read_bytes(), filetype="pdf")

    sample("split")
    q.get_by_text("더보기 · 쪽 넣기").click()
    click("역순으로")
    click("홀수 쪽")
    click("출력 미리보기")
    q.locator(".mp-paper canvas").first.wait_for()
    assert [page.get_text().splitlines()[1] for page in pdf()] == ["Studio", "River"]
    print("page order OK")
    sample("merge")
    q.get_by_label("1번 파일 포함할 쪽").fill("2")
    click("순서 뒤집기")
    assert q.get_by_label("2번 파일 포함할 쪽").input_value() == "2"
    assert [page.get_text().splitlines()[1] for page in pdf()] == ["Studio", "Evening", "Summer"]
    q.locator(".mp-grip").first.drag_to(q.locator(".mp-grip").last)
    assert q.get_by_label("1번 파일 포함할 쪽").input_value() == "2"
    print("merge drag and ranges OK")
    sample("photos")
    q.locator(".mp-turn").click()
    doc = pdf()
    assert doc[0].rect.width < doc[0].rect.height
    click("되돌리기")
    doc = pdf()
    assert doc[0].rect.width > doc[0].rect.height
    print("photo turn OK")
    sample("xlsx-to-pdf")
    original = pdf()[0].get_pixmap().samples
    click("셀로 범위 선택")
    click("C3")
    click("B1")
    assert q.locator(".mp-cells [aria-pressed=true]").count() == 6
    assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if art:
        q.screenshot(path=Path(art)/"cells-400.jpg",quality=95)
    click("범위 적용")
    address = q.locator(".mp-settings input[type=text]")
    assert address.input_value() == "B1:C3"
    selected = pdf()[0].get_pixmap().samples
    assert original != selected
    address.fill("A1:B2")
    link.wait_for()
    address.fill("B1:C3")
    assert selected == pdf()[0].get_pixmap().samples
    print("sheet range OK")
    sample("qr")
    payload = q.locator("textarea").input_value()
    for name in ["남색", "청록", "자주", "검정"]:
        click(name)
        png = download()
        if name == "청록":
            assert (18,86,88) in Image.open(png).convert("RGB").get_flattened_data()
        q.locator("textarea").fill("")
        q.locator(".mp-scanner input").set_input_files(
            {"name":"test.png","mimeType":"image/png","buffer":png.read_bytes()})
        q.wait_for_function("s=>document.querySelector('textarea').value===s",arg=payload)
    print("QR readback OK")
    sample("text")
    source = q.get_by_label("원문", exact=True)
    source.fill("나10\n가\n나2")
    q.get_by_label("줄 정렬").select_option("asc")
    click("결과로 계속 편집")
    assert source.input_value() == "가\n나2\n나10"
    click("되돌리기")
    assert source.input_value() == "나10\n가\n나2"
    assert not errors, errors
    print("text undo OK")
    browser.close()
