"""Run on a built app with local examples only."""
import os
from pathlib import Path
from PIL import Image
import fitz
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (400,1400):
        q=browser.new_page(viewport=dict(width=width,height=980))
        q.set_default_timeout(30000)
        errors=[]
        q.on("pageerror",lambda e:errors.append(str(e)))
        q.on("request",lambda r:errors.append(r.url) if r.method not in ["GET","HEAD"] else None)
        def click(name):q.get_by_role("button",name=name,exact=True).click()
        link=q.locator(".mp-primary a")
        def sample(mode):
            q.goto(os.environ["BASE_URL"]+"#/tools/"+mode)
            click("예제로 미리보기")
            link.wait_for()
        def download():
            with q.expect_download() as d:link.click()
            return d.value.path()
        def drag(selector,x,y,u,v):
            c=q.locator(selector)
            c.scroll_into_view_if_needed()
            box=c.bounding_box()
            def move(a,b,n):q.mouse.move(box['x']+box['width']*a,box['y']+box['height']*b,steps=n)
            move(x,y,1)
            q.mouse.down()
            move(u,v,10)
            q.mouse.up()
        def shot(name):
            q.mouse.move(1,1)
            q.evaluate('scrollTo(0,0)')
            q.wait_for_timeout(220)
            assert q.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
            if folder:=os.getenv("CAPTURE_DIR"):q.screenshot(path=Path(folder)/f"{name}{width}.jpg",quality=95)
        sample('cutout')
        def pixel():return Image.open(download()).convert("RGBA").getpixel((500,325))
        assert pixel()[3]>200
        click("지우기")
        drag('.retouch canvas',.4,.5,.6,.5)
        assert pixel()[3]==0
        click("복원")
        drag('.retouch canvas',.4,.5,.6,.5)
        assert pixel()[3]>245
        click("하늘색 배경")
        assert Image.open(download()).convert("RGBA").getpixel((2,2))==(188,223,245,255)
        q.get_by_label("작업 배율").select_option("2")
        q.get_by_label("작업 배율").select_option("1")
        shot('cutout')
        print(width,"brush and background OK")
        workers = []
        q.on("worker", lambda w: workers.append(w.url) if w.url.endswith("/worker.min.js") else None)
        sample("ocr")
        assert '2026' in q.get_by_label("추출한 글").input_value()
        click('영역 선택')
        drag('.read-target',.035,.07,.91,.30)
        click('선택 영역 읽기')
        text=download().read_text()
        assert "2026" in text and "Studio" not in text,text
        assert len(workers) == 1, workers
        shot('ocr')
        print(width,"OCR OK",text)
        sample("split")
        def pdf():
            return fitz.open(stream=download().read_bytes(),filetype="pdf")
        original=pdf()
        click("서명·필기")
        pen='.pen-paper canvas+canvas'
        q.locator(pen).wait_for()
        drag(pen,.15,.26,.52,.3)
        click("형광펜")
        drag(pen,.07,.158,.39,.158)
        click("텍스트")
        q.get_by_label("넣을 내용").fill("MINOPACK")
        drag(pen,.54,.15,.56,.15)
        click("메모")
        q.get_by_label("넣을 내용").fill("검토 완료")
        drag(pen,.6,.21,.6,.21)
        annotated=pdf()
        assert "River" in annotated[0].get_text()
        assert annotated[1].get_pixmap().samples==original[1].get_pixmap().samples
        def pix(doc):return Image.frombytes("RGB",(595,842),doc[0].get_pixmap().samples)
        before,after=pix(original),pix(annotated)
        for x,y in [(.3,.278),(.35,.158),(.6,.16),(.61,.22)]:
            box=(int(x*595)-6,int(y*842)-6,int(x*595)+6,int(y*842)+6)
            assert before.crop(box).tobytes()!=after.crop(box).tobytes(),(x,y)
        shot("pdf")
        click("쪽 편집")
        click("회전")
        rotated=pdf()
        assert rotated[0].rotation==90
        click("서명·필기")
        q.locator(pen).wait_for()
        drag(pen,.56,.52,.81,.52)
        assert pdf()[0].get_pixmap().samples!=rotated[0].get_pixmap().samples
        click("되돌리기")
        assert pdf()[0].get_pixmap().samples==rotated[0].get_pixmap().samples
        print(width,"PDF notes, text, page isolation, rotation, undo OK")
        assert not errors,errors
        q.close()
