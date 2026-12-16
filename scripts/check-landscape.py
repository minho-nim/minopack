"""Verify live scene resources, rotation and motion controls on a local build."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    for on in (True, False):
        page = browser.new_page(viewport={"width":400,"height":780}, service_workers="block")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("**/api.open-meteo.com/**", lambda r: r.abort())
        page.clock.set_fixed_time("2026-12-15T04:24:00Z")
        if not on:
            page.add_init_script("""localStorage.setItem("minopack:scenery:v1",
              JSON.stringify({cars:false,train:false,ferry:false,power:true}))""")
        page.goto(os.environ["BASE_URL"])
        for w,h in [(400,780),(1400,844),(400,780)]:
            page.set_viewport_size({"width":w,"height":h})
            phone = str(w<h).lower()
            page.wait_for_selector(f'.landscape[data-painted][data-phone="{phone}"]')
            assert page.locator(".offices,.light-trails,.riverside").count()==0
            assert page.locator("#head-beam").count()==1
            assert page.locator(".bank.ferry").count()==int(on)
            assert page.locator(".commuter").count()==2*on
            assert page.locator(".commuter > .train-glints").count()==2*on
            if on:
                assert page.locator(".train-glints").first.evaluate("e=>getComputedStyle(e).opacity")=="0"
            assert page.locator(".sedan,.bridge-auto").count()==14*on
            if not on: assert page.locator(".cloud-band").count()==0
            assert page.evaluate("""()=>Array.from(document.querySelectorAll('.landscape canvas'))
              .reduce((sum,c)=>sum+c.width*c.height*4,0)<17*1024*1024""")
            assert not errors, errors
        page.close()
    for power in (False,True):
        page=browser.new_page(viewport={"width":400,"height":844}, service_workers="block")
        page.route("**/api.open-meteo.com/**",lambda r:r.abort())
        page.add_init_script("""localStorage.setItem("minopack:scenery:v1",
          JSON.stringify({weather:"비",power:%s}))""" % str(power).lower())
        page.goto(os.environ["BASE_URL"].rstrip("/")+"/?studio=1")
        page.wait_for_selector("#studio[data-active] canvas.window-rain")
        assert not page.locator(".airliner").count()
        for motion in ("no-preference","reduce"):
            page.emulate_media(reduced_motion=motion)
            page.wait_for_timeout(300)
            moving=page.locator("canvas.window-rain").evaluate("""async canvas=>{
              const before=canvas.toDataURL();
              await new Promise(resolve=>setTimeout(resolve,650));
              return before!==canvas.toDataURL();
            }""")
            assert moving==(not power and motion=="no-preference")
        page.close()
    browser.close()
    print("한강 배경 화면 회전, 조명, 교통 설정, 캔버스 용량 확인 완료")
