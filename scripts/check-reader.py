"""Check the selected PDF page, zoom and exported page order in Chromium."""
import os
import fitz
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for width in (400, 1400):
        q = browser.new_page(viewport=dict(width=width, height=860), service_workers="block")
        q.set_default_timeout(9000)
        errors = []
        q.on("pageerror", lambda error: errors.append(str(error)))
        q.goto(os.environ["BASE_URL"] + "#/tools/split")
        q.get_by_text("예제로 미리보기", exact=True).first.click()
        reader = q.locator(".pdf-reader")
        canvas = reader.locator("canvas")
        canvas.wait_for()
        assert q.evaluate("document.documentElement.scrollWidth") == width
        assert canvas.bounding_box()["height"] < reader.bounding_box()["height"]
        page = q.get_by_label("이동할 쪽")
        page.fill("2")
        page.press("Enter")
        reader.locator('[aria-label="2쪽 미리보기"] canvas').wait_for()
        size = canvas.bounding_box()["width"]
        q.get_by_label("문서 확대").click()
        assert abs(canvas.bounding_box()["width"] / size - 1.25) < .02
        q.get_by_label("문서 배율 초기화").click()
        q.locator('.mp-thumbs [data-position="1"]').press("ArrowRight")
        reader.locator('[aria-label="3쪽 미리보기"] canvas').wait_for()
        q.get_by_role("button", name="앞으로", exact=True).click()
        assert q.locator(".mp-thumbs [data-position]").evaluate_all(
            "els=>els.map(e=>e.getAttribute('aria-label'))"
        ) == ["1쪽", "3쪽", "2쪽"]
        q.get_by_role("button", name="회전", exact=True).click()
        q.locator(".mp-downloads a").first.wait_for()
        with q.expect_download() as download:
            q.locator(".mp-downloads a").first.click()
        with fitz.open(download.value.path(), filetype="pdf") as doc:
            assert len(doc) == 3
            assert doc[1].rect.width > doc[1].rect.height
            assert doc[0].rect.width < doc[0].rect.height
        assert not errors, errors
        print(width, "PDF navigation, zoom, reorder, rotation and export passed")
        q.close()
    browser.close()
