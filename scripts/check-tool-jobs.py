"""Verify local worker output and interruption on the built tools."""
import os
import zipfile
import fitz
from PIL import Image
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    for width in (400, 1400):
        page = browser.new_page(viewport={"width": width, "height": 980}, service_workers="block")
        page.set_default_timeout(45000)
        errors, workers = [], []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("request", lambda r: errors.append(r.url) if r.method not in ("GET", "HEAD") else None)
        page.on("worker", lambda w: workers.append(w.url))
        def visit(mode):
            page.goto(os.environ["BASE_URL"] + "#/tools/" + mode, wait_until="domcontentloaded")
            page.locator(f'[data-mode="{mode}"] .mp-work').wait_for()
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        def button(name):
            return page.get_by_role("button", name=name, exact=True)
        def download():
            link = page.locator(".mp-primary a").first
            link.wait_for()
            with page.expect_download() as d:
                link.click()
            return d.value.path()
        visit("image")
        button("예제로 미리보기").click()
        page.get_by_label("저장 형식").select_option("png")
        page.locator(".mp-primary a").first.wait_for()
        button("레이어").click()
        button("마스크").click()
        canvas = page.locator(".ly canvas")
        canvas.scroll_into_view_if_needed()
        canvas.evaluate("""c=>c.addEventListener('pointermove',e=>{
            if (!e.buttons) return;
            const r=c.getBoundingClientRect();
            Object.defineProperty(e,'getCoalescedEvents',{value:()=>[
                {clientX:r.left+r.width*.5,clientY:r.top+r.height*.3}]});
        },{capture:true})""")
        box=canvas.bounding_box()
        page.mouse.move(box['x']+box['width']*.2,box['y']+box['height']*.7)
        page.mouse.down()
        page.mouse.move(box['x']+box['width']*.8,box['y']+box['height']*.7)
        page.mouse.up()
        button("적용").click()
        with Image.open(download()) as image:
            assert image.convert("RGBA").getpixel((image.width//2,int(image.height*.3)))[3]==0
        print(width, "batched mask stroke OK")
        for tool in ("ocr","cutout"):
            visit(tool)
            button("예제로 미리보기").click()
            page.locator(".mp-job button").evaluate("b=>b.click()")
            expect(page.get_by_role("alert")).to_contain_text("취소")
            button("다시 시도").click()
            assert download().stat().st_size>0
            print(width, tool, "cancel and retry OK")
        visit("text")
        page.locator(".mp-open-text input").set_input_files({"name":"large.txt","mimeType":"text/plain","buffer":("서울   한강\n"*6000).encode()})
        assert download().read_text() == "서울 한강\n" * 6000
        area=page.get_by_label("원문",exact=True)
        area.fill("새   문서")
        assert download().read_text()=="새 문서"
        area.evaluate("""field=>{
            field.focus();
            field.setSelectionRange(1,4);
            const data = new DataTransfer();
            data.setData('text/plain','서울   한강\\r\\n'.repeat(8000));
            field.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,cancelable:true,bubbles:true}));
        }""")
        assert download().read_text()=="새"+"서울 한강\n"*8000+"문서"
        print(width, "long text OK")
        visit("qr")
        qr = page.get_by_label("QR 코드 내용")
        qr.fill("한강의 오후 123")
        png = download().read_bytes()
        qr.fill("")
        page.locator(".mp-scanner input").set_input_files(
            {"name":"test.png","mimeType":"image/png","buffer":png})
        expect(qr).to_have_value("한강의 오후 123", timeout=20000)
        print(width, "QR roundtrip OK")
        visit("zip")
        page.locator(".mp-drop input").set_input_files(
            {"name":"test.txt","mimeType":"text/plain","buffer":b"abc"*1500000})
        page.locator(".mp-job button").evaluate("b=>b.click()")
        button("다시 시도").click()
        with zipfile.ZipFile(download()) as z:
            assert z.read("test.txt")==b"abc"*1500000
        button("압축 풀기").click()
        page.locator(".extra-files a").first.wait_for()
        print(width, "ZIP cancellation, retry, unzip OK")
        visit("scan")
        workers.clear()
        button("예제로 미리보기").click()
        with fitz.open(stream=download().read_bytes(),filetype="pdf") as doc:
            assert len(doc)==2 and "2026" in doc[0].get_text()
        count = workers.count(os.environ["BASE_URL"]+"engines/runtime/worker.min.js")
        button("2번 위로").evaluate("b=>b.click()")
        with fitz.open(stream=download().read_bytes(),filetype="pdf") as doc:
            assert "STUDIO" in doc[0].get_text() and "2026" in doc[1].get_text()
        assert count == workers.count(os.environ["BASE_URL"]+"engines/runtime/worker.min.js") == 1, workers
        print(width, "scan reorder without OCR OK")
        assert not errors, errors
        page.close()
    browser.close()
