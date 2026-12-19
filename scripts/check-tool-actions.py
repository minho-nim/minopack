"""Exercise the built-in tool workspace at phone and desktop widths."""
import os
import fitz
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for width in (400, 1400):
        page = browser.new_page(viewport={"width": width, "height": 880}, service_workers="block")
        page.set_default_timeout(10000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        def button(label):
            return page.get_by_role("button", name=label, exact=True)
        def demo(mode):
            page.goto(os.environ["BASE_URL"]+"#/tools/"+mode, wait_until="domcontentloaded")
            page.locator(f'[data-mode="{mode}"] .mp-work').wait_for()
            button("예제로 미리보기").click()
            page.locator(".mp-primary a").first.wait_for(timeout=50000)
            assert page.locator(".tool-window").evaluate("e=>e.scrollWidth<=e.clientWidth")
            print(width, mode)
        def pdf():
            with page.expect_download(timeout=45000) as d:
                page.locator(".mp-primary a").first.click(timeout=45000)
            return fitz.open(stream=d.value.path().read_bytes(), filetype="pdf")

        demo("image")
        preview = page.locator(".mp-compare").first
        preview.hover()
        page.mouse.down()
        expect(preview).to_have_attribute("data-view", "원본")
        page.mouse.up()
        expect(preview).to_have_attribute("data-view", "결과")
        if width == 400:
            page.locator(".studio-save").click()
            page.get_by_label("저장 파일 이름").fill("test-export")
            with page.expect_download() as d:
                page.locator(".save-confirm").click()
            assert d.value.suggested_filename == "test-export.jpg"
            expect(page.locator(".save-confirm")).to_be_hidden()

        demo("text")
        button("변경 비교").click()
        expect(page.locator(".line-diff del").first).to_be_visible()
        button("결과 보기").click()
        demo("qr")
        button("QR 읽기").click()
        expect(page.locator(".mp-scanner")).to_be_visible()
        button("QR 만들기").click()
        expect(page.locator(".mp-scanner")).to_be_hidden()
        demo("xlsx-to-pdf")
        page.locator(".print-quick").get_by_text("가로", exact=True).click()
        with pdf() as doc:
            assert doc[0].rect.width > doc[0].rect.height
        demo("split")
        with pdf() as doc:
            assert len(doc)==3
        demo("scan")
        button("1번 사진 회전").click()
        with pdf() as doc:
            assert len(doc)==2
            a, b = [p.get_image_info()[0] for p in doc]
            assert a["height"] > a["width"] and b["width"] > b["height"]
        demo("ocr")
        button("영역 선택").click()
        target = page.locator(".read-target")
        target.scroll_into_view_if_needed()
        bounds = target.bounding_box()
        def drag(x,y,dx,dy):
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+dx,y+dy,steps=5)
            page.mouse.up()
        drag(bounds["x"]+12,bounds["y"]+12,100,60)
        box = page.locator(".read-box")
        old = box.bounding_box()
        drag(old["x"]+50,old["y"]+30,20,10)
        assert box.bounding_box()["x"] > old["x"]+15
        demo("cutout")
        button("지우기").click()
        expect(page.locator(".brush-footprint")).to_be_attached()
        demo("zip")
        with page.expect_file_chooser():
            button("파일 압축").click()
        assert not errors, errors
        page.close()
    browser.close()
