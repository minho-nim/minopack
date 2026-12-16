"""Check a real drag, timer tap, reduced motion and passive cooling."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w in (400,1400,320):
        q=b.new_page(viewport=dict(width=w,height=844 if w!=320 else 568),has_touch=w<500,
                     reduced_motion="reduce" if w==320 else "no-preference")
        q.set_default_timeout(8000)
        errors=[]
        q.on('pageerror',lambda e:errors.append(str(e)))
        q.clock.set_fixed_time('2026-06-15T11:30:00+09:00')
        q.route('**/api.open-meteo.com/**',lambda r:r.abort())
        q.goto(os.environ['BASE_URL'].rstrip('/')+'/?studio=1',wait_until='networkidle')
        q.wait_for_timeout(600)
        def snap(n):
            if 'CAPTURE_DIR' in os.environ:
                q.screenshot(path=os.path.join(os.environ['CAPTURE_DIR'],n+str(w)+'.jpg'),quality=97)
        def angle(key):
            return q.locator('.desk-art').evaluate('(e,k)=>parseFloat(e.style.getPropertyValue("--"+k))||0',key)
        mouth=q.locator('.coffee ellipse')
        old=mouth.bounding_box()
        snap('hot')
        box=q.locator('.object.cup').bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        q.mouse.move(x,y)
        q.mouse.down()
        q.mouse.move(x-.12*w,y-70,steps=6)
        q.wait_for_timeout(350)
        snap('tilt')
        new=mouth.bounding_box()
        assert abs(new['x']-old['x']+.12*w)<12 and abs(new['y']-old['y']+70)<8,(old,new)
        if w==320:assert angle('tilt')==angle('wave')==0
        else:assert angle('tilt')<0 and angle('wave')>0
        q.mouse.up()
        q.wait_for_timeout(500)
        assert not q.locator('.focus-cup').is_visible()
        q.click('.object.cup')
        q.wait_for_selector('.focus-cup[open]')
        q.keyboard.press('Escape')
        q.clock.set_fixed_time('2026-06-15T11:46:00+09:00')
        q.evaluate('document.dispatchEvent(new Event("visibilitychange"))')
        assert q.locator('.steam').evaluate("e=>e.style.display==='none'")
        assert not errors,errors
        print(w,'ok')
        q.close()
