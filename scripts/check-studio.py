from playwright.sync_api import sync_playwright
import os
base=os.environ['BASE_URL'].rstrip('/')+'/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in [400,1400]:
        q=b.new_page(viewport={'width':width,'height':844})
        errors=[]
        q.on('pageerror',lambda e:errors.append(str(e)))
        q.clock.set_fixed_time('2026-06-15T01:24:00Z')
        q.route('https://api.open-meteo.com/**', lambda r:r.abort())
        q.goto(base+'#/kit',wait_until='networkidle')
        q.get_by_role("button",name="대시보드 접기").click()
        q.wait_for_selector("#board",state="hidden")
        q.set_default_timeout(3500)
        assert q.evaluate('document.documentElement.scrollWidth <= innerWidth')
        q.screenshot(path=f'/tmp/home-{width}.png')
        q.locator('.studio-enter').click()
        q.wait_for_timeout(950)
        print(width,q.evaluate('[scrollY,document.body.scrollHeight]'))
        q.screenshot(path=f'/tmp/desk-{width}.png')
        q.locator('.object.lamp').click()
        assert q.locator('.illuminated').count()
        q.locator('.object.speaker').click()
        assert q.locator('.speaker').get_attribute('aria-pressed')=='true'
        q.locator('.second').click()
        q.locator('.paper').click()
        q.locator('textarea').fill('메모 확인')
        q.keyboard.press('Escape')
        q.locator('.studio-back').click()
        q.wait_for_timeout(950)
        assert q.evaluate('scrollY')==0
        q.reload(wait_until='networkidle')
        q.keyboard.press("Escape")
        q.mouse.wheel(0,960)
        q.wait_for_timeout(900)
        q.locator('.paper').click()
        assert q.locator('textarea').input_value()=='메모 확인'
        q.keyboard.press('Escape')
        q.locator('.monitor').click()
        q.wait_for_selector('.catalog-row')
        q.evaluate("localStorage.setItem('minopack:kit:v1', JSON.stringify({version:1,pinned:[],recent:[],theme:'light'}))")
        q.goto(base+"#/kit")
        q.reload(wait_until="networkidle")
        q.keyboard.press("Escape")
        q.wait_for_selector(".kit-panel .empty")
        q.locator(".studio-enter").focus()
        q.keyboard.press("Enter")
        q.wait_for_timeout(900)
        assert q.locator(".studio-back").evaluate("e=>e===document.activeElement")
        assert not errors,errors
        q.close()
    b.close()
