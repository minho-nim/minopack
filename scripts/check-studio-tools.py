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
        import io,zipfile
        def go(path):
            q.goto(os.environ["BASE_URL"]+"#/tools/"+path)
            q.wait_for_timeout(180)
        def photo(name,color):
            buf=io.BytesIO()
            Image.new("RGB",(120,80),color).save(buf,"PNG")
            return dict(name=name,mimeType="image/png",buffer=buf.getvalue())
        def load(items):
            q.locator(".mp-drop input").set_input_files(items)
        red=photo("red.png","red")
        blue=photo("blue.png","blue")
        go("stitch")
        load([red,blue])
        assert Image.open(download()).size==(120,160)
        q.get_by_label("연결 방향").select_option("across")
        img=Image.open(download())
        assert img.size==(240,80) and img.getpixel((160,30))[2]==255
        print(width,'join OK')
        go("colors")
        load(red)
        click("팔레트에 추가")
        assert download().read_text()=="#FF0000"
        if width==400:
            click("파일함")
            q.locator(".desk-dialog[open]").wait_for()
            q.keyboard.press("Escape")
            q.locator(".studio-dock button").last.click()
            q.locator("#mp-properties:popover-open").wait_for()
            q.keyboard.press("Escape")
        else:
            q.get_by_label("설정 패널 너비").press("ArrowLeft")
            assert q.locator("#mp-properties").bounding_box()["width"]>=359
        print(width,"palette and dock OK")
        sample("watermark")
        before=download().read_bytes()
        q.get_by_label("문구 위치").select_option("center")
        assert before!=download().read_bytes()
        shot("watermark")
        load(red)
        link.wait_for()
        assert q.get_by_placeholder("사진에 넣을 문구").input_value()==""
        print(width,"watermark OK")
        go("batch")
        load([red,dict(name="bad.png",mimeType="image/png",buffer=b"bad"),blue])
        click("실패한 사진 다시 시도")
        q.get_by_label("일괄 파일 이름").fill("서울")
        with zipfile.ZipFile(download()) as z:assert z.namelist()==["서울-01.jpg","서울-03.jpg"],z.namelist()
        q.locator(".mp-name").last.click()
        assert q.locator(".mp-compare figure:visible").count()==2
        shot("batch")
        print(width,"partial ZIP OK")
        go("image")
        buf=io.BytesIO()
        doc=Image.new("RGB",(500,400),"#333333")
        for x in range(50,450):
            k=160+(x-50)//5
            doc.paste((k,k,k),(x,40,x+1,360))
        doc.save(buf,"PNG")
        load([dict(name="page.png",mimeType="image/png",buffer=buf.getvalue())])
        link.wait_for()
        click("문서 스캔")
        q.locator(".mp-region img").wait_for()
        q.get_by_label("그림자 완화").check()
        click("적용")
        img=Image.open(download())
        assert 390<img.width<410 and img.getpixel((20,100))[0]>220,img.size
        print(width,"scan OK")
        click("레이어")
        click("사각형")
        q.get_by_text("자유 변형",exact=False).first.click()
        q.get_by_label("레이어 너비").press("ArrowRight")
        q.get_by_label("채우기 없음").check()
        shot("shape")
        click("적용")
        link.wait_for()
        sample("split")
        click("서명·필기")
        pen='.pen-paper canvas+canvas'
        q.locator(pen).wait_for()
        drag(pen,.13,.18,.37,.19)
        click("직접 선택")
        drag(pen,.24,.185,.48,.3)
        assert q.get_by_label("필기 선택",exact=True).input_value()=="0"
        click("이 쪽 서명 보관")
        click("다음 페이지")
        q.locator(pen).wait_for()
        click("위치 지정")
        drag(pen,.6,.3,.6,.3)
        click("페이지 편집")
        click("여러 쪽 선택")
        click("1쪽")
        click("2쪽")
        q.locator('[data-position="0"]').drag_to(q.locator('[data-position="2"]'))
        out=fitz.open(stream=download().read_bytes(),filetype="pdf")
        assert "Studio" in out[0].get_text(),out[0].get_text()
        print(width,"signature and reorder OK")
        assert not errors,errors
        q.close()
