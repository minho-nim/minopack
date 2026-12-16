"""Run on a local production build using BASE_URL. CAPTURE_DIR is optional."""
import os
from playwright.sync_api import sync_playwright

scenes=[
    ("spring","04-08T11:20",0,16),
    ("summer","07-16T21:20",63,25),
    ("autumn","11-03T17:30",1,13),
    ("winter","01-08T12:00",73,-4)
]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in [400,1400,320]:
        for name,date,code,temp in scenes:
            if width==320 and name!="spring":continue
            errors=[]
            page=browser.new_page(viewport={'width':width,'height':568 if width==320 else 844},
                has_touch=width<500,reduced_motion="reduce" if width==320 else "no-preference")
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_default_timeout(7000)
            stamp="2026-"+date
            page.clock.set_fixed_time(stamp+':00+09:00')
            page.route('**/api.open-meteo.com/**',lambda r:r.fulfill(json={'current':{
                'time':stamp,'weather_code':code,'temperature_2m':temp,'wind_speed_10m':18,'wind_direction_10m':270}}))
            if width==320:
                page.add_init_script("""localStorage.setItem('minopack:kit:v1',JSON.stringify({version:1,pinned:[],recent:[],theme:'system'}))""")
            page.goto(os.environ['BASE_URL'],wait_until='networkidle')
            page.wait_for_selector('.grove')
            def snap(label):
                if 'CAPTURE_DIR' in os.environ:
                    page.wait_for_timeout(450)
                    page.screenshot(path=os.path.join(os.environ['CAPTURE_DIR'],label+name+str(width)+'.jpg'),quality=95)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert page.locator('.grove .falling-leaf').count()==dict(spring=3,summer=0,autumn=9,winter=0)[name]
            if width==320:
                assert page.locator('.kit-panel .empty').is_visible()
                assert page.locator(".kit-panel .empty").evaluate("el=>getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)'")
                assert page.locator('.falling-leaf').first.evaluate("e=>getComputedStyle(e).animationName==='none'")
            if name=="summer":
                page.wait_for_selector('.light-trails')
                assert page.locator('.headlights .beam').first.evaluate("e=>getComputedStyle(e).fill.includes('head-beam') && !getComputedStyle(e).fill.includes('tall')")
                assert page.locator('.river-moon:visible').count()>0
            if name=="winter":page.wait_for_selector('.street-surface.snow')
            snap("home-")
            if name=="autumn":
                page.evaluate("window.scrollTo({top:document.body.scrollHeight,behavior:'instant'})")
                page.wait_for_selector('#studio[data-active]')
                page.wait_for_timeout(650)
                page.mouse.move(width*.961,350)
                page.mouse.down()
                page.mouse.move(width*.63,275,steps=10)
                page.mouse.up()
                page.wait_for_timeout(950)
                assert float(page.get_attribute('.object.curtain','aria-valuenow'))>0
                snap('desk-')
            assert not errors,errors
            print(width,name,"ok")
            page.close()
