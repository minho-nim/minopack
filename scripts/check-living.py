"""Exercise placement, ink, desktop and return to the home scene."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w in (400,1400,320):
        q=b.new_page(viewport=dict(width=w,height=844 if w!=320 else 568),has_touch=w<500)
        q.set_default_timeout(6500)
        errors=[]
        q.on('pageerror',lambda e:errors.append(str(e)))
        q.clock.set_fixed_time('2026-06-15T10:30:00+09:00')
        q.route('**/api.open-meteo.com/**',lambda r:r.abort())
        q.goto(os.environ['BASE_URL']+'?studio=1',wait_until='networkidle')
        q.wait_for_timeout(650)
        def snap(n):
            if 'CAPTURE_DIR' in os.environ:
                q.wait_for_timeout(360)
                q.screenshot(path=os.environ['CAPTURE_DIR']+'/'+n+str(w)+'.jpg',quality=94)
        def btn(name):
            q.get_by_role('button',name=name,exact=True).click()
        def drag(el,x,y,dx,dy):
            box=el.bounding_box()
            a=box['x']+x*box['width']
            c=box['y']+y*box['height']
            q.mouse.move(a,c)
            q.mouse.down()
            q.mouse.move(a+dx,c+dy,steps=4)
            q.mouse.up()
        btn('작업실 도구')
        btn('작업실 꾸미기')
        btn('소품 위치 편집')
        snap('place')
        drag(q.locator('[aria-label="머그잔 이동"]'),.5,.5,w*.035,0)
        q.locator('[aria-label="스탠드 이동"]').press('ArrowDown')
        q.locator('[aria-label="노트 이동"]').press('ArrowLeft')
        btn('저장')
        q.reload(wait_until='networkidle')
        q.wait_for_timeout(550)
        for key in ('cup-dx','lamp-dy','paper-dx'):
            val=q.locator('.desk-art').evaluate('(e,key)=>parseFloat(e.style.getPropertyValue("--"+key))',key)
            assert val, (key,val)
        q.click('.object.paper')
        btn('손글씨')
        q.wait_for_timeout(420)
        drag(q.locator('.ink-pad'),.15,.55,80,-46)
        q.wait_for_selector(".ink-pad polyline")
        btn('이 장 고정')
        snap('ink')
        btn('새 장')
        btn('글자')
        q.wait_for_timeout(320)
        q.fill('textarea[aria-label="메모 내용"]','둘째 장')
        drag(q.locator('.leaf'),.15,.45,110,0)
        q.wait_for_selector('.ink-pad polyline')
        btn('메모 닫기')
        q.click('.desk-screen>button')
        q.fill('.monitor-search input','Val')
        q.click('.minimize')
        snap('wall')
        before=q.locator(".wall-shortcut").first.bounding_box()
        drag(q.locator('.wall-shortcut').first,.5,.5,0,120)
        assert q.evaluate("!!localStorage.getItem('minopack:desktop:v1')")
        snap('wallMoved')
        assert q.locator(".wall-shortcut").first.bounding_box()["y"]>before["y"]+45
        btn('작업실 앱')
        assert q.input_value('.monitor-search input')=='Val'
        q.click('.close-tools')
        btn('작업실 도구')
        btn('공간 소리')
        q.locator('[aria-label="도시"]').press('ArrowRight')
        q.click('.sound-toggle')
        snap('sounds')
        q.keyboard.press('Escape')
        q.click('.room-home')
        q.wait_for_selector('body:not(.at-desk)')
        assert not errors,errors
        print(w,'ok')
        q.close()
