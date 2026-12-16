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
        if q.locator("#board[open]").count():
            q.get_by_role("button",name="대시보드 접기").click()
        q.wait_for_selector("#board",state="hidden")
        q.set_default_timeout(3500)
        assert q.evaluate('document.documentElement.scrollWidth <= innerWidth')
        q.screenshot(path=f'/tmp/home-{width}.png')
        q.locator('.studio-enter').click()
        q.wait_for_timeout(950)
        print(width,q.evaluate('[scrollY,document.body.scrollHeight]'))
        monitor=q.locator(".desk-screen")
        assert monitor.evaluate("e=>getComputedStyle(e,'::after').content")== "none"
        dock=monitor.locator(".screen-dock a")
        assert dock.count()==4
        for icon in dock.all():
            assert icon.get_attribute("href") and icon.get_attribute("target")=="_blank"
            icon.click(trial=True)
        start=monitor.bounding_box()
        for x in (5,width-5,width//2):
            q.mouse.move(x,420)
            q.wait_for_timeout(500)
            assert monitor.bounding_box()==start, "마우스 이동 시 모니터 위치가 변경됨"
        q.mouse.move(width-20,190)
        q.wait_for_timeout(350)
        assert q.locator(".object.curtain").evaluate("""e=>e.matches(":hover") &&
            getComputedStyle(e).backgroundColor==="rgba(0, 0, 0, 0)" """), "커튼 밑단에 조작 영역이 노출됨"
        q.mouse.move(width//2,420)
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
        assert q.locator(".paper[data-written=true]").count()==1
        q.locator(".cup").click()
        timer=q.locator(".focus-cup")
        timer.get_by_text("5분",exact=True).click()
        timer.get_by_text("시작",exact=True).click()
        q.keyboard.press("Escape")
        q.clock.set_fixed_time("2026-06-15T01:25:00Z")
        q.locator("[data-object=cup]").click()
        q.wait_for_function("document.querySelector('.focus-cup time').innerText==='04:00'")
        timer.get_by_text("일시정지").click()
        timer.get_by_text("계속").click()
        q.clock.set_fixed_time("2026-06-15T01:29:00Z")
        timer.get_by_text("다시 시작").wait_for()
        q.keyboard.press("Escape")
        q.get_by_role("button",name="모니터 확대").click(position={"x":12,"y":12})
        field=q.locator(".monitor-search input")
        field.fill("건강 식단")
        assert q.locator(".monitor-view li").count()==1
        field.fill("검색결과없음")
        q.locator(".monitor-view [role=status]").wait_for()
        q.keyboard.press("Escape")
        assert q.locator(".monitor-view li").count()==16
        q.locator(".monitor-view section > a").click()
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
