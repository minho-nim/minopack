"""Exercise monitor sorting, pin sync, and room preset persistence on a local build."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w,h in [(400,844),(1400,844),(320,568)]:
        q=browser.new_page(viewport={'width':w,'height':h},has_touch=w<500,
            reduced_motion='reduce' if w==320 else 'no-preference')
        q.set_default_timeout(6000)
        errors=[]
        q.on('pageerror',lambda e:errors.append(str(e)))
        q.clock.set_fixed_time('2026-06-15T17:30:00+09:00')
        q.route('**/api.open-meteo.com/**',lambda r:r.abort())
        q.goto(os.environ['BASE_URL'].rstrip('/')+'/?studio=1',wait_until='networkidle')
        q.wait_for_selector('#studio[data-active]')
        q.wait_for_timeout(750)
        def snap(name):
            if 'CAPTURE_DIR' in os.environ:
                q.mouse.move(5,200)
                q.wait_for_timeout(360)
                q.screenshot(path=os.path.join(os.environ['CAPTURE_DIR'],name+str(w)+'.jpg'),quality=94)
        def order(selector):
            return q.locator(selector).evaluate_all('els=>els.map(e=>e.href)')
        icons='.screen-dock .launch'
        orig=order(icons)
        assert len(orig)==4
        def point(i):
            box=q.locator(icons).nth(i).bounding_box()
            return (box['x']+box['width']/2,box['y']+box['height']/2)
        x,y=point(0)
        end,_=point(2)
        if w<500:
            session=q.context.new_cdp_session(q)
            def touch(t,px):
                session.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[] if t=='touchEnd' else [{'x':px,'y':y}]})
            touch('touchStart',x)
            touch('touchMove',end)
            touch('touchEnd',end)
        else:
            q.mouse.move(x,y)
            q.mouse.down()
            q.mouse.move(end,y,steps=6)
            q.mouse.up()
        q.wait_for_timeout(350)
        expected=[orig[1],orig[2],orig[0],orig[3]]
        print(w,order(icons))
        assert order(icons)==expected and len(q.context.pages)==1
        assert order('.kit-panel .tile')==expected
        q.locator(icons).nth(2).press("Alt+ArrowLeft")
        assert order(icons)==[orig[1],orig[0],orig[2],orig[3]]
        q.click('.desk-screen>button')
        q.click('.pin-app[aria-label*="Valumin"]')
        assert len(order(icons))==3
        q.click('.pin-app[aria-label*="Valumin"]')
        assert order(icons)[3]==orig[0]
        snap('favorites')
        q.click('.close-tools')
        q.wait_for_selector(".room-catalog",state="hidden")
        q.locator('.lamp').press('End')
        assert q.get_attribute('.lamp','aria-valuenow')=='100'
        q.locator('.object.curtain').press('ArrowRight')
        def decorate():
            q.click('[aria-label="작업실 도구"]')
            q.click('[aria-label="작업실 꾸미기"]')
        decorate()
        def pick(label):
            q.locator('.decor').get_by_text(label,exact=True).click()
        def save(name):
            q.fill('.decor input',name)
            q.click('.decor form button')
        pick('세이지')
        pick("차콜")
        pick('월넛')
        pick('밤')
        pick('책갈피')
        snap('design')
        pick('내 프리셋')
        save('저녁 독서')
        pick('디자인')
        pick('기본 디자인 복원')
        pick('자동')
        pick('내 프리셋')
        save('한강 작업실')
        snap('presets')
        q.keyboard.press('Escape')
        q.locator('.lamp').press('Home')
        q.wait_for_timeout(400)
        q.reload(wait_until='networkidle')
        assert order(icons)[3]==orig[0]
        decorate()
        pick('내 프리셋')
        q.click('[aria-label="저녁 독서 적용"]')
        assert q.get_attribute('#studio','data-screen')=='밤'
        assert q.locator(".task-lamp:visible").first.get_attribute("data-shade")=="차콜"
        assert q.get_attribute('.lamp','aria-valuenow')=='100'
        q.click('[aria-label="한강 작업실 삭제"]')
        pick('삭제')
        assert q.locator('.saved-room').count()==1
        assert q.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('.decor').scrollWidth<=document.querySelector('.decor').clientWidth")
        q.keyboard.press('Escape')
        snap('restored')
        q.click('.desk-screen>button')
        for i in range(4):
            q.locator('.pin-app[aria-pressed=true]').first.click()
        q.keyboard.press('Escape')
        q.wait_for_selector('.room-catalog',state='hidden')
        q.click('.empty-dock')
        q.locator('.pin-app').first.click()
        assert len(order(icons))==1
        q.keyboard.press('Escape')
        q.wait_for_selector('.room-catalog',state='hidden')
        q.context.route('**/Valumin/',lambda r:r.fulfill(body='ok',content_type='text/html'))
        with q.expect_popup() as opened:
            q.locator(icons).first.click()
        assert 'Valumin' in opened.value.url
        opened.value.close()
        assert not errors,errors
        print(w,'ok')
        q.close()
