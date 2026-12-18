"""Exercise window gestures, file handoff, switching and recovery."""
from playwright.sync_api import sync_playwright
import os
base=os.environ["BASE_URL"]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w in [1400,400]:
        p=b.new_page(viewport=dict(width=w,height=860),has_touch=w<761,service_workers='block')
        p.set_default_timeout(16000)
        errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(base+'#/tools/image')
        f=p.locator('.tool-window')
        f.wait_for()
        p.wait_for_timeout(1400)
        def drag(loc,x,y):
            box=loc.bounding_box();sx=box['x']+box['width']/2;sy=box['y']+box['height']/2
            if w < 761:
                session = p.context.new_cdp_session(p)
                for name, points in [("touchStart", [dict(x=sx,y=sy)]), ("touchMove", [dict(x=sx+x,y=sy+y)]), ("touchEnd", [])]:
                    session.send("Input.dispatchTouchEvent",dict(type=name,touchPoints=points))
                session.detach()
            else:
                p.mouse.move(sx,sy)
                p.mouse.down()
                p.mouse.move(sx+x,sy+y,steps=7)
                p.mouse.up()
            p.wait_for_timeout(390)
        start=f.bounding_box()
        if w>760:
            drag(f.locator('h1'),83,65)
            assert abs(f.bounding_box()['x']-start['x']-83)<3
            drag(f.locator('.win-grip'),100,65)
            assert abs(f.bounding_box()['width']-start['width']-100)<3
        else:
            drag(f.locator('h1'),0,-86)
            assert f.get_attribute('data-fullscreen')=='true'
            drag(f.locator('h1'),0,126)
            p.locator('.tools-enter').click()
            f.get_by_label('이전 크기로').click()
        f.get_by_text('예제로 미리보기',exact=True).click()
        f.get_by_label('저장 형식').select_option('png')
        f.locator('.mp-downloads a').first.wait_for()
        f.get_by_text('변환한 사진을 PDF로',exact=True).click()
        p.wait_for_url('**/#/tools/photos')
        p.locator('.mp-work[data-active=true]').wait_for()
        f.get_by_label('창 전환',exact=True).first.click()
        p.wait_for_timeout(500)
        f.locator('.win-picker button').filter(has_text='이미지 편집').click()
        p.wait_for_url('**/#/tools/image')
        f.locator('.mp-downloads a').first.wait_for()
        assert f.get_by_label('저장 형식').input_value()=='png'
        f.get_by_label('창 닫기').click()
        f.wait_for(state="detached")
        p.locator('.tools-enter').click()
        p.locator('.window-home .win-switch').click()
        f.locator('.win-picker button').filter(has_text='이미지 편집').click()
        f.locator('.mp-downloads a').first.wait_for()
        assert f.get_by_label('저장 형식').input_value()=='png'
        assert not errors, errors
        print('pass',w)
        p.close()
    b.close()
