"""Check that built-in tools stay on the home scene and retain edits in this tab."""
import os
import re
from playwright.sync_api import sync_playwright, expect

base = os.environ["BASE_URL"]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for width in (320, 400, 1400):
        p = browser.new_page(viewport=dict(width=width, height=860), service_workers="block")
        p.set_default_timeout(15000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("popup", lambda tab: errors.append(tab.url))
        p.goto(base + "#/kit", wait_until="domcontentloaded")
        dock = p.locator(".tools-enter")
        frame = p.locator(".tool-window")
        dock.click()
        p.locator('.mp-gallery a[href*="/tools/image"]').first.click()
        p.locator(".mp-work").wait_for()
        expect(p.locator(".scene")).to_have_class(re.compile(r"\bpaused\b"))
        start = frame.bounding_box()
        frame.get_by_text("예제로 미리보기", exact=True).click()
        frame.get_by_label("저장 형식").select_option("png")
        frame.locator(".mp-downloads a").first.wait_for()
        assert frame.bounding_box()["width"] > start["width"]
        frame.get_by_label("최소화", exact=True).click()
        expect(frame).to_be_hidden()
        expect(dock).to_have_attribute("href", "#/tools/image")
        dock.click()
        expect(frame.get_by_label("저장 형식")).to_have_value("png")
        frame.locator(".mp-downloads a").first.wait_for()
        frame.get_by_label("최대화", exact=True).click()
        assert frame.bounding_box()["width"] == width
        frame.get_by_label("이전 크기로").click()
        frame.get_by_label("창 닫기").click()
        frame.wait_for(state="detached")
        expect(dock).to_have_attribute("href", "#/tools")
        for mode in "cutout ocr split xlsx-to-pdf scan zip qr text".split():
            p.goto(base + "#/tools/" + mode, wait_until="domcontentloaded")
            p.locator(f'[data-mode="{mode}"] .mp-work').wait_for()
            assert frame.evaluate("e=>e.scrollWidth<=e.clientWidth"), (width, mode)
        assert not errors, errors
        print(width, "dock, retained PNG selection, window controls and tool widths passed")
        p.close()
    browser.close()
