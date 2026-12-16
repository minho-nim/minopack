from playwright.sync_api import sync_playwright
import os
base=os.environ['BASE_URL'].rstrip('/')+'/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in [390,1400]:
        q=b.new_page(viewport={'width':width,'height':844},timezone_id='America/New_York')
        errors=[]
        q.on('pageerror',lambda e:errors.append(str(e)))
        q.clock.set_fixed_time('2026-06-15T01:24:00Z')
        q.route('https://api.open-meteo.com/**', lambda r:r.fulfill(json={'current':{'temperature_2m':24,'weather_code':0,'time':'2026-06-15T10:15'},'daily':{'sunrise':['2026-06-15T05:11'],'sunset':['2026-06-15T19:50']}}))
        q.goto(base+'#/apps',wait_until='networkidle')
        assert q.locator('.catalog-row').count()==16 and q.locator('.scene.day').count()
        assert q.locator('time').inner_text()=='10:24'
        assert '24°' in q.locator('.seoul').inner_text()
        q.screenshot(path=f'artifacts/day-{width}.png')
        q.get_by_role('button',name='배경 감상').click()
        assert not q.locator('.catalog').is_visible()
        q.get_by_role('button',name='앱 화면으로 돌아가기').click()
        q.get_by_role('link',name='앱 검색',exact=True).click()
        q.get_by_role('searchbox').fill('minoom')
        assert q.locator('.catalog-row').count()==1
        q.get_by_role('button',name='초기화',exact=True).click()
        assert q.locator('.catalog-row').count()==16
        assert not errors,errors
        q.close()
    b.close()
    print('서울 시각·날씨, 배경 감상과 복귀, 검색: 통과')
