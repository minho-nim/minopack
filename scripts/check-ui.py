from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os
root=Path(__file__).resolve().parents[1]
BASE=os.environ.get('BASE_URL','http://localhost:3000/').rstrip('/')+'/'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 # Rasterize the app's own SVG for PWA/iOS install icons.
 page=browser.new_page(device_scale_factor=1)
 svg=(root/'public/icons/minopack.svg').read_text().replace('<svg ','<svg width="100%" height="100%" ')
 for name,size in [('minopack-192.png',192),('minopack-512.png',512),('apple-touch-icon.png',180)]:
  page.set_viewport_size({'width':size,'height':size})
  page.set_content('<style>html,body{margin:0;width:100%;height:100%}</style>'+svg)
  page.screenshot(path=str(root/'public/icons'/name))
 errors=[]
 context=browser.new_context(viewport={'width':1400,'height':1000})
 page=context.new_page()
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(BASE+'#/kit');page.evaluate('localStorage.clear()');page.reload();page.get_by_role('button',name='대시보드 접기').click();page.wait_for_selector('.kit-card')
 assert page.locator('.kit-card').count()==4
 assert page.locator('.recent-row').count()==0
 page.get_by_role('button',name='편집',exact=True).click()
 page.get_by_role('button',name='Valumin 뒤로 이동',exact=True).click()
 assert page.locator('.editing-app strong').first.inner_text()=='NutriFit'
 page.get_by_role('button',name='Valumin 내 앱에서 빼기',exact=True).click()
 assert page.locator('.kit-card').count()==3
 page.get_by_role('button',name='되돌리기',exact=True).click()
 assert page.locator('.kit-card').count()==4
 page.get_by_role('button',name='완료',exact=True).click()
 page.reload();page.get_by_role('button',name='대시보드 접기').click();page.wait_for_selector('.kit-card')
 assert page.locator('.kit-card .app-copy strong').first.inner_text()=='NutriFit'
 page.goto(BASE+'#/apps')
 assert page.locator('.catalog-row').count()==9
 page.get_by_role('button',name='게임',exact=True).click()
 assert page.locator('.catalog-row').count()==3
 page.get_by_role('button',name='전체',exact=True).click()
 page.get_by_role('searchbox',name='앱 찾기').fill('없는앱')
 assert page.get_by_text('찾는 앱이 없어요').is_visible()
 page.get_by_role('button',name='검색 초기화').click()
 page.get_by_role('link',name='MINOVA 앱 소개',exact=True).click()
 page.get_by_role('heading',name='MINOVA',exact=True).wait_for()
 assert page.get_by_role('link',name='앱 열기',exact=True).get_attribute('href')=='https://minho-nim.github.io/MINOVA/'
 page.goto(BASE+'#/kit')
 with page.expect_popup() as popup:
  page.get_by_role('link',name='Valumin 열기 (새 탭)',exact=True).click()
 popup.value.close()
 assert page.locator('.recent-row').count()==1
 # Launcher references: visible search, keyboard entry, and predictable recovery.
 page.goto(BASE+'#/kit')
 page.get_by_role('textbox',name='전체 앱 검색',exact=True).fill('운동')
 page.wait_for_url('**/#/apps')
 assert page.locator('.catalog-row').count()==1
 assert '운동' in page.get_by_role('status').inner_text()
 page.get_by_role('button',name='초기화',exact=True).click()
 assert page.locator('.catalog-row').count()==9
 page.goto(BASE+'#/kit');page.keyboard.press('Control+k')
 page.wait_for_function("document.activeElement?.getAttribute('aria-label')==='앱 찾기'")
 page.get_by_role('searchbox',name='앱 찾기').fill('없는앱')
 page.keyboard.press('Escape')
 assert page.get_by_role('searchbox',name='앱 찾기').input_value()==''
 page.goto(BASE+'#/kit');page.get_by_role('button',name='편집',exact=True).click();page.keyboard.press('Escape')
 page.get_by_role('button',name='편집',exact=True).wait_for()
 assert page.get_by_role('button',name='편집',exact=True).evaluate('(e)=>e===document.activeElement')
 # Restore defaults for consistent deliverable screenshots.
 page.evaluate("localStorage.setItem('minopack:kit:v1',JSON.stringify({version:1,pinned:['valumin','nutrifit','musclemap','choicepilot'],recent:[],theme:'light'}))")
 results=[]
 for width in [320,400,768,1400]:
  page.set_viewport_size({'width':width,'height':900 if width<700 else 1000})
  for route,label in [('/kit','kit'),('/apps','apps'),('/app/valumin','detail'),('/settings','settings')]:
   page.goto(BASE+'#'+route);page.reload();page.wait_for_timeout(150)
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),f'overflow {width} {route}'
   broken=page.locator('img').evaluate_all('(imgs)=>imgs.filter(i=>!i.complete||i.naturalWidth===0).map(i=>i.src)')
   assert not broken,broken
   if width in [400,1400]:page.screenshot(path=str(root/f'artifacts/{label}-{width}.png'),full_page=True)
   results.append({'width':width,'route':route,'overflow':False,'broken_images':0})
 page.goto(BASE+'#/settings')
 page.get_by_role('button',name='어둡게',exact=True).click()
 assert page.evaluate('document.documentElement.dataset.theme')=='dark'
 page.get_by_role('button',name='밝게',exact=True).click()
 assert not errors,errors
 (root/'artifacts/ui-check.json').write_text(json.dumps({'checks':results,'page_errors':errors,'functional_checks':'pin, undo, ordering, persistence, search, filter, detail, external launch, recents, themes passed'},ensure_ascii=False,indent=2))
 browser.close()
 print('화면 16개 조합: 가로 넘침 0, 깨진 이미지 0. 키트 편집·되돌리기·저장·검색·분류·소개·외부 실행·최근 실행·테마 통과.')
