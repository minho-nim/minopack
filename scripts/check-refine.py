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
            q.wait_for_timeout(350)
            assert q.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
            if folder:=os.getenv("CAPTURE_DIR"):q.screenshot(path=Path(folder)/f"{name}{width}.jpg",quality=95)
        q.goto(os.environ["BASE_URL"]+"#/tools")
        q.locator(".mp-import").wait_for()
        assert not q.locator('.mp-convert a').first.is_visible()
        shot("home")
        q.get_by_label("간편 도구 검색").fill('HEIC')
        q.locator('.mp-convert a').first.wait_for()
        sample("image")
        click("크게 보기")
        view=q.locator('.mp-viewport')
        box=view.bounding_box()
        x,y=box["x"]+box["width"]/2,box["y"]+box["height"]/2
        client=q.context.new_cdp_session(q)
        def touch(kind,points):
            client.send("Input.dispatchTouchEvent",dict(type="touch"+kind,touchPoints=[dict(x=x+dx,y=y,id=i) for i,dx in enumerate(points)]))
            q.wait_for_timeout(100)
        touch("Start",[-50,50])
        touch("Move",[-95,95])
        touch("Move",[-120,70])
        touch("End",[])
        print(width,"zoom",q.get_by_label("기본 배율로 복원").inner_text(),view.evaluate('e=>[e.clientWidth,e.scrollWidth,e.scrollLeft]'))
        assert view.evaluate("e=>e.scrollWidth>e.clientWidth*1.8 && e.scrollLeft>0")
        shot("zoom")
        click("닫기")
        click("부분 보정")
        c=q.locator(".local-adjust canvas")
        c.scroll_into_view_if_needed()
        q.wait_for_timeout(350)
        b=c.bounding_box()
        import math
        for i in range(61):
            a=i*math.pi/30
            q.mouse.move(b['x']+b['width']*(.5+.3*math.cos(a)),b['y']+b['height']*(.52+.32*math.sin(a)))
            if not i:q.mouse.down()
        q.mouse.up()
        q.locator(".local-adjust input").first.fill("-35")
        q.get_by_label("경계 부드럽게").fill("6")
        shot("soft")
        click("적용")
        assert Image.open(download()).width>100
        sample("split")
        original=download().read_bytes()
        click("페이지 편집")
        click("서명·필기")
        pen='.pen-paper canvas+canvas'
        q.locator(pen).wait_for()
        drag(pen,.15,.25,.35,.27)
        click("이 쪽 서명 보관")
        q.get_by_label("서명 이름").fill("검토")
        click("이 쪽 서명 보관")
        q.get_by_label("보관한 서명").select_option("0")
        assert q.get_by_label("서명 이름").input_value()=="검토"
        click("페이지 편집")
        click("회전")
        click("쪽 복제")
        q.wait_for_timeout(900)
        def pdf():return fitz.open(stream=download().read_bytes(),filetype="pdf")
        doc=pdf()
        print(width,len(doc),doc[1].rotation)
        assert len(doc)==4 and doc[1].rotation==90
        assert doc[1].get_pixmap().samples==doc[0].get_pixmap().samples
        q.wait_for_timeout(1800)
        shot("pages")
        import base64
        dt=q.evaluate_handle("""s=>{const dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],"test.pdf",{type:"application/pdf"}));return dt}""",base64.b64encode(original).decode())
        target=q.locator(".mp-thumbs button").first
        target.dispatch_event('drop',dict(dataTransfer=dt,clientX=0))
        q.wait_for_timeout(1000)
        doc=pdf()
        assert len(doc)==7 and doc[0].rotation==0 and doc[3].rotation==90
        print(width,"drop OK")
        q.goto(os.environ["BASE_URL"]+"#/tools/text")
        q.get_by_label("원문",exact=True).fill("local note")
        q.goto(os.environ["BASE_URL"]+"#/kit")
        q.locator('.studio-enter').wait_for(state="attached")
        if q.locator("#board[open]").count():click("대시보드 접기")
        q.locator('.studio-enter').click()
        q.wait_for_timeout(1100)
        q.get_by_role("button",name="모니터 확대").click(position={"x":12,"y":12})
        q.locator('.resume-work').wait_for()
        shot("desk")
        q.locator('.resume-work').click()
        assert q.get_by_label("원문",exact=True).input_value()=="local note"
        print(width,"resume OK")
        assert not errors,errors
        q.close()
