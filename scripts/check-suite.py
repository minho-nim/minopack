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
            q.wait_for_timeout(2000)
            assert q.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
            if folder:=os.getenv("CAPTURE_DIR"):q.screenshot(path=Path(folder)/f"{name}{width}.jpg",quality=95)
        import zipfile
        q.on("dialog",lambda d:d.accept())
        def pdf():
            return fitz.open(stream=download().read_bytes(),filetype="pdf")
        sample("scan")
        if width==400:
            click("작업 설정으로 이동")
            panel=q.locator("#mp-properties:popover-open")
            client=q.context.new_cdp_session(q)
            def swipe(d):
                b=panel.locator("h2").bounding_box()
                for event,y in [("touchStart",0),("touchMove",d),("touchEnd",d)]:
                    client.send("Input.dispatchTouchEvent",dict(type=event,touchPoints=[] if event=="touchEnd" else [dict(x=b["x"]+25,y=b["y"]+17+y)]))
                q.wait_for_timeout(200)
            swipe(-75)
            assert panel.get_attribute("data-tall")=="true"
            shot("gesture")
            swipe(75)
            assert panel.get_attribute("data-tall")=="false"
            swipe(75)
            panel.wait_for(state="hidden")
            print("swipe OK")
        doc=pdf()
        print(width,[page.get_text() for page in doc])
        assert len(doc)==2 and '2026' in doc[0].get_text() and 'STUDIO' in doc[1].get_text()
        shot("scan")
        sample("zip")
        with zipfile.ZipFile(download()) as z:assert z.read("작업 메모.txt")==b'MINOPACK'
        click("압축 풀기")
        q.locator(".extra-files a").first.wait_for()
        shot("zip")
        print(width,"ZIP OK")
        sample("csv")
        q.get_by_label("2행 1열",exact=True).fill('컵, "접시"')
        assert '"컵, ""접시"""' in download().read_text()
        shot("table")
        print(width,"CSV OK")
        sample("json")
        q.get_by_label("JSON 원문").fill('{"id": 9876543210123456789}')
        click("한 줄로")
        assert download().read_text()=='{"id":9876543210123456789}'
        click("파일")
        q.get_by_label("보관할 작업 이름").fill("검토본")
        click("보관함에 추가")
        click("패널 닫기")
        q.locator(".mp-home-link").click()
        click("검토본 복제")
        click("검토본 복사본 이름 변경")
        q.get_by_label("작업 이름").fill("최종본")
        click("이름 적용")
        shot("archive")
        click("최종본 이어하기")
        assert download().read_text()=='{"id":9876543210123456789}'
        print(width,"JSON archive OK")
        sample("split")
        original=download().read_bytes()
        click("페이지 편집")
        click("빈 쪽 삽입")
        q.wait_for_timeout(700)
        doc=pdf()
        assert len(doc)==4 and not doc[1].get_text() and doc[2].get_text()
        q.get_by_label("삽입할 PDF").set_input_files(dict(name='pages.pdf',mimeType='application/pdf',buffer=original))
        q.wait_for_timeout(700)
        assert len(pdf())==7
        shot("insert")
        click("서명·필기")
        click("메모")
        q.get_by_label("넣을 내용").fill("검토")
        drag('.pen-paper canvas+canvas',.6,.21,.6,.21)
        q.get_by_label("필기 선택",exact=True).select_option("0")
        q.get_by_label("선택한 필기 내용").fill("검토 완료")
        shot('note')
        print(width,"PDF OK")
        sample("image")
        q.get_by_label("저장 형식").select_option("png")
        q.wait_for_timeout(500)
        def image():return Image.open(download()).convert('RGB')
        orig=image()
        click("부분 보정")
        c=q.locator(".local-adjust canvas")
        c.scroll_into_view_if_needed()
        q.wait_for_timeout(400)
        b=c.bounding_box()
        for i,(x,y) in enumerate([(.2,.2),(.8,.2),(.8,.8),(.2,.8),(.2,.2)]):
            q.mouse.move(b["x"]+b["width"]*x,b["y"]+b["height"]*y,steps=6)
            if not i:q.mouse.down()
        q.mouse.up()
        q.locator('.local-adjust input').first.fill('-45')
        shot("lasso")
        click("적용")
        after=image()
        center=orig.width//2,orig.height//2
        assert orig.getpixel(center)!=after.getpixel(center) and orig.getpixel((1,1))==after.getpixel((1,1))
        click("레이어")
        click("사각형")
        q.get_by_label("혼합",exact=True).select_option("multiply")
        click("적용")
        assert after.getpixel(center)!=image().getpixel(center)
        assert not errors,errors
        print(width,"image OK")
        q.close()
