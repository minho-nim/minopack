"""Check touch, keyboard, existing multi-page notes, storage failure and residual rain."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in (400,1400,320):
        page=browser.new_page(viewport={'width':width,'height':844 if width>320 else 568},has_touch=width<500)
        page.set_default_timeout(6000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.clock.set_fixed_time('2026-06-15T19:40:00+09:00')
        page.route('**/api.open-meteo.com/**',lambda r:r.fulfill(json={'current':{
            'time':'2026-06-15T19:40','weather_code':1,'temperature_2m':24,'cloud_cover':18}}))
        page.add_init_script("""sessionStorage.setItem('minopack:last-rain',String(Date.parse('2026-06-15T19:37:00+09:00')))""")
        page.goto(os.environ['BASE_URL'].rstrip('/')+'/?studio=1',wait_until='networkidle')
        def snap(name):
            if 'CAPTURE_DIR' in os.environ:
                page.mouse.move(4,155)
                page.wait_for_timeout(500)
                page.screenshot(path=os.path.join(os.environ['CAPTURE_DIR'],name+str(width)+'.jpg'),quality=95)
        page.wait_for_selector('#studio[data-active] .window-rain')
        page.wait_for_timeout(700)
        assert page.locator('.window-rain').evaluate('el=>Number(el.style.opacity)<1')
        snap('desk')
        page.click('.object.paper')
        assert page.locator('.bookmark').is_disabled()
        page.fill('.notebook textarea','오늘의 할 일')
        page.click('[aria-label="새 장"]')
        page.fill('.notebook textarea','한강에서 보낸 저녁\n\n해가 질 무렵, 다리 위로 기차가 지나갔다.\n내일은 조금 더 일찍 나가 볼 것.')
        page.click('.bookmark')
        snap('note')
        page.get_by_label('메모 목록').select_option('0')
        assert page.input_value('.notebook textarea')=='오늘의 할 일'
        page.keyboard.press('Escape')
        page.wait_for_selector('.paper-tab')
        page.reload(wait_until='networkidle')
        page.wait_for_selector('#studio[data-active]')
        page.locator('.object.paper').press('Enter')
        assert page.input_value('.notebook textarea').startswith('한강')
        page.wait_for_timeout(350)
        assert page.locator('.notebook').evaluate('el=>el.scrollWidth<=el.clientWidth')
        page.click('.bookmark')
        page.wait_for_selector('.paper-tab',state='detached')
        page.evaluate("() => { Storage.prototype.setItem=()=>{throw Error('quota')} }")
        page.fill('.notebook textarea','다시 적은 메모')
        assert '저장하지 못' in page.inner_text('.notebook small')
        assert not errors,errors
        print(width,'ok')
        page.close()
