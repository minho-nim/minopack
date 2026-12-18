"""Regression check for fast handwriting, touch capture and vector PDF export."""
import os
import fitz
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for width in (400, 1400):
        page = browser.new_page(viewport={"width": width, "height": 980},
                                has_touch=True, service_workers="block")
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("request", lambda req: errors.append(req.url)
                if req.method not in ("GET", "HEAD") else None)
        page.goto(os.environ["BASE_URL"] + "#/tools/split", wait_until="domcontentloaded")
        page.locator(".mp-drop input[type=file]").set_input_files(
            {"name": "wrong.txt", "mimeType": "text/plain", "buffer": b"invalid"})
        page.locator(".mp-work [role=alert]").first.wait_for()
        page.get_by_role("button", name="예제로 미리보기").click()
        link = page.locator(".mp-primary a")
        link.wait_for()
        page.get_by_role("button", name="서명·필기").click()
        pen = page.get_by_label("PDF 필기", exact=True)
        assert page.get_by_label("필기 선택", exact=True).is_disabled()
        pen.scroll_into_view_if_needed()
        box = pen.bounding_box()

        def xy(x, y):
            return {"x": box["x"] + x * box["width"], "y": box["y"] + y * box["height"]}

        # Start and end lie on the same horizontal line. Only the batched
        # intermediate samples describe the handwritten loop.
        pen.evaluate("""el => el.addEventListener('pointermove', e => {
            if (!e.buttons || e.pointerType !== 'mouse') return;
            const r = el.getBoundingClientRect();
            Object.defineProperty(e, 'getCoalescedEvents', {value: () =>
              [[.3,.28],[.52,.32],[.36,.59],[.30,.42],[.53,.37]].map(([x,y]) =>
                ({clientX:r.left+x*r.width, clientY:r.top+y*r.height}))});
        }, {capture:true})""")
        page.mouse.move(**xy(.2, .47))
        page.mouse.down()
        page.mouse.move(**xy(.72, .47))
        page.mouse.up()
        page.get_by_role("button", name="이 쪽 서명 보관").wait_for()
        assert abs(pen.bounding_box()["y"] - box["y"]) < 1
        client = page.context.new_cdp_session(page)
        for i, (x, y) in enumerate([(.2,.7),(.35,.6),(.49,.79),(.67,.7)]):
            client.send("Input.dispatchTouchEvent", {
                "type": "touchMove" if i else "touchStart", "touchPoints": [xy(x,y)]})
        client.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
        page.locator('[aria-label="필기 선택"] option').nth(2).wait_for(state="attached")
        assert page.get_by_label("필기 선택", exact=True).is_enabled()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if folder := os.getenv("CAPTURE_DIR"):
            page.locator(".pdf-pen").screenshot(path=f"{folder}/signature-{width}.png")
        with page.expect_download() as event:
            link.click()
        with fitz.open(stream=event.value.path().read_bytes(), filetype="pdf") as doc:
            first = doc[0]
            strokes = [d for d in first.get_drawings() if d["type"] == "s"
                       and any(item[0] == "c" for item in d["items"])]
            assert len(strokes) >= 2, strokes
            assert strokes[-2]["rect"].height > first.rect.height * .12
            assert strokes[-1]["rect"].height > first.rect.height * .04
        assert not errors, errors
        print(width, "batched handwriting, touch, stable position and curved PDF OK")
        page.close()
    browser.close()
