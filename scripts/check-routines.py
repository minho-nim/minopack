"""Check scheduled rooms, focus overrides, and opt-in sound."""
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
        q.add_init_script("""
          window.audio=[];window.AudioContext=class extends AudioContext{constructor(){super();audio.push(this)}};
          localStorage.setItem("minopack:scenery:v1", JSON.stringify({weather:"비"}));
          const key="minopack:studio-levels:v1";
          if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({lamp:12,curtain:2,presets:[
            {name:"한강 아침",room:{lamp:20,curtain:0,screen:"새벽"}},
            {name:"저녁 독서",room:{lamp:72,curtain:15,screen:"노을",wood:"월넛"}},
            {name:"심야",room:{lamp:42,curtain:50,screen:"밤"}}]}));
        """)
        q.goto(os.environ['BASE_URL'].rstrip('/')+'/?studio=1',wait_until='networkidle')
        q.wait_for_selector('#studio[data-active]')
        q.wait_for_timeout(750)
        def snap(name):
            if 'CAPTURE_DIR' in os.environ:
                q.mouse.move(5,200)
                q.wait_for_timeout(360)
                q.screenshot(path=os.path.join(os.environ['CAPTURE_DIR'],name+str(w)+'.jpg'),quality=94)
        def lamp(value):
            q.wait_for_selector(f'.lamp[aria-valuenow="{value}"]')
        q.click('[aria-label="작업실 도구"]')
        snap('tools')
        q.click('[aria-label="작업실 꾸미기"]')
        q.locator('.decor').get_by_text('시간대',exact=True).click()
        for label,name in [('아침·낮','한강 아침'),('저녁','저녁 독서'),('심야','심야')]:
            q.get_by_label(label+" 프리셋").select_option(label=name)
        snap('schedule')
        lamp(20)
        q.keyboard.press('Escape')
        q.click('.object.cup')
        q.get_by_label("집중 중 프리셋").select_option(label="심야")
        q.locator('.focus-cup').get_by_text('5분',exact=True).click()
        q.click('.focus-toggle')
        lamp(42)
        snap('focus')
        q.click('.focus-toggle')
        lamp(20)
        q.click('.focus-toggle')
        q.clock.set_fixed_time('2026-06-15T17:36:00+09:00')
        lamp(20)
        q.clock.set_fixed_time('2026-06-15T18:01:00+09:00')
        q.reload(wait_until='networkidle')
        lamp(72)
        q.wait_for_timeout(700)
        q.click('[aria-label="작업실 도구"]')
        q.click('button[aria-label="공간 소리"]')
        assert q.evaluate('audio.length')==0
        q.click('.sound-toggle')
        q.wait_for_function('audio[0].state==="running"')
        snap('sound')
        q.keyboard.press('Escape')
        q.click('.room-home')
        q.wait_for_function('audio[0].state==="closed"')
        q.evaluate("localStorage.setItem('minopack:studio-levels:v1','{}')")
        q.reload(wait_until="networkidle")
        q.click('[aria-label="작업실 도구"]')
        q.click('[aria-label="작업실 꾸미기"]')
        q.locator(".decor").get_by_text("시간대",exact=True).click()
        assert q.get_by_label("저녁 프리셋").is_disabled()
        q.get_by_text("프리셋 만들기",exact=True).click()
        assert q.get_by_label("프리셋 이름").is_visible()
        assert not errors,errors
        print(w,'ok')
        q.close()
