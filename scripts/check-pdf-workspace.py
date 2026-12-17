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
        q.set_default_timeout(8000)
        errors=[]
        q.on("pageerror",lambda e:errors.append(str(e)))
        q.on("request",lambda r:errors.append(r.url) if r.method not in ["GET","HEAD"] else None)
        link=q.locator(".mp-primary a")
        def download():
            with q.expect_download() as d:link.click()
            return d.value.path()
        def shot(name):
            q.mouse.move(1,1)
            q.evaluate('scrollTo(0,0)')
            q.wait_for_timeout(350)
            assert q.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
            if folder:=os.getenv("CAPTURE_DIR"):q.screenshot(path=Path(folder)/f"{name}{width}.jpg",quality=95)
        base=os.environ['BASE_URL']+'#/tools'
        q.goto(base)
        q.locator('.mp-gallery a').first.wait_for()
        assert q.locator('.mp-gallery a').count()==9
        shot('tools')
        q.get_by_label('간편 도구 검색').fill('PDF 합치기')
        q.locator('.mp-gallery a[href$="/split"]').click()
        pick=q.locator('.mp-drop input')
        def check(mode,pages):
            q.locator(f'[data-mode="{mode}"] .mp-primary a').wait_for()
            with fitz.open(stream=download().read_bytes(),filetype='pdf') as doc:assert len(doc)==pages
            print(width,mode,pages)
        def switch(name):q.locator('.pdf-modes').get_by_text(name,exact=True).click()
        def samplepdf(n):
            with fitz.open() as doc:
                for i in range(n):doc.new_page().insert_text((72,80),str(i))
                return dict(name=f"{n}.pdf",mimeType='application/pdf',buffer=doc.tobytes())
        shot('start')
        pick.set_input_files([samplepdf(1),samplepdf(2)])
        check('merge',3)
        switch('쪽 편집')
        q.locator('[data-mode="split"] .mp-drop input').set_input_files('public/seoul.webp')
        check('photos',1)
        switch('PDF 합치기')
        check('merge',3)
        switch('쪽 편집')
        q.locator('[data-mode="split"] .mp-drop input').set_input_files(samplepdf(2))
        check('split',2)
        q.wait_for_timeout(1850)
        shot("pdf")
        switch('사진을 PDF로')
        check('photos',1)
        switch('쪽 편집')
        check('split',2)
        if source:=os.getenv("HEIC_SAMPLE"):
            q.goto(base+"/image")
            q.locator('[data-mode="image"] .mp-drop input').set_input_files(source)
            assert Image.open(download()).format=="JPEG"
            print(width,"HEIC OK")
        assert not errors,errors
        q.close()
