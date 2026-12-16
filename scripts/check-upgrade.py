from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json
BASE=os.environ.get('BASE_URL','http://localhost:3000/').rstrip('/')+'/'
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 c=b.new_context(viewport={'width':1400,'height':1000});q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)));q.goto(BASE+'#/apps')
 q.get_by_role('button',name='담은 앱만',exact=True).click();assert q.locator('.catalog-row').count()==4
 q.get_by_role('button',name='초기화',exact=True).click();assert q.locator('.catalog-row').count()==16
 q.set_viewport_size({"width":400,"height":900});q.get_by_role("button",name="필터",exact=True).click()
 for width in [320,400,768,1400]:
  q.set_viewport_size({'width':width,'height':900})
  for mode,label in [('grid','아이콘 보기'),('list','목록 보기')]:
   q.get_by_role('button',name=label,exact=True).click()
   assert q.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,mode)
   assert q.locator('.catalog-row').count()==16
   if width in [400,1400]:q.screenshot(path=str(root/f'artifacts/browse-{mode}-{width}.png'),full_page=True)
 q.reload();q.get_by_role('button',name='목록 보기',exact=True).wait_for();assert q.get_by_role('button',name='목록 보기',exact=True).get_attribute('aria-pressed')=='true'
 q.evaluate("document.documentElement.style.zoom='2'");assert q.evaluate('document.documentElement.scrollWidth<=innerWidth');q.evaluate("document.documentElement.style.zoom='1'")
 # Preserve unreadable original data, including across any unrelated preference write.
 damaged='{"version":1,"pinned":"damaged"}'
 bad=b.new_context(accept_downloads=True);bad.add_init_script('localStorage.setItem("minopack:kit:v1",'+json.dumps(damaged)+')')
 page=bad.new_page();page.goto(BASE+'#/kit');page.get_by_role('alert').wait_for()
 assert page.evaluate('localStorage.getItem("minopack:kit:v1")')==damaged
 assert page.evaluate('localStorage.getItem("minopack:kit:v1:recovery")')==damaged
 page.get_by_role('link',name='설정',exact=True).click();page.get_by_role('heading',name='복구용 원본 보관 중',exact=True).wait_for()
 with page.expect_download() as dl:page.get_by_role('button',name='원본 내려받기',exact=True).click()
 assert Path(dl.value.path()).read_text()==damaged
 assert not errors,errors
 b.close();print('아이콘/목록 8조합·담은 앱 필터·보기 설정 유지·200% 확대·손상 원본 보존/내려받기: 통과')
