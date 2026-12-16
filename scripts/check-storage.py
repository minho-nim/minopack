from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os
root=Path(__file__).resolve().parents[1]
BASE=os.environ.get('BASE_URL','http://localhost:3000/').rstrip('/')+'/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 c=b.new_context(accept_downloads=True);page=c.new_page();page.goto(BASE+'#/settings')
 page.get_by_role('button',name='백업 저장',exact=True).wait_for()
 with page.expect_download() as d:page.get_by_role('button',name='백업 저장',exact=True).click()
 backup=json.loads(Path(d.value.path()).read_text());assert len(backup['pinned'])==4
 page.on('dialog',lambda d:d.accept())
 file=root/'artifacts/restore-example.json';file.write_text(json.dumps({'version':1,'pinned':['minova'],'recent':[],'theme':'light'}))
 page.locator('input[type=file]').set_input_files(str(file))
 page.get_by_text('앱 구성을 복원했어요.',exact=True).wait_for()
 page.goto(BASE+'#/kit');page.locator('.kit-card').wait_for();assert page.locator('.kit-card').count()==1
 assert page.locator('.kit-card strong').first.inner_text()=='MINOVA'
 # Wait until shell caches are complete and the page is controlled.
 page.evaluate('navigator.serviceWorker.ready')
 page.reload();page.wait_for_function('!!navigator.serviceWorker.controller')
 c.set_offline(True);page.reload();page.get_by_role("button",name="대시보드 접기").click();page.get_by_role('heading',name='내 앱',exact=True).wait_for()
 assert page.locator('.kit-card').count()==1
 page.goto(BASE+'#/apps');page.locator('.catalog-row').first.wait_for();assert page.locator('.catalog-row').count()==16
 assert page.locator('img').evaluate_all('(xs)=>xs.every(i=>i.complete&&i.naturalWidth>0)')
 c.set_offline(False)
 blocked=b.new_context();blocked.add_init_script("Storage.prototype.setItem=function(){throw new DOMException('blocked','QuotaExceededError')}")
 q=blocked.new_page();q.goto(BASE+'#/kit');q.get_by_role('alert').wait_for();assert '저장하지 못했어요' in q.get_by_role('alert').inner_text()
 q.get_by_role('link',name='전체 앱',exact=True).first.click();q.get_by_role('button',name='MINOVA 내 앱에 담기',exact=True).click()
 q.get_by_role('link',name='내 앱',exact=True).first.click();q.wait_for_timeout(100);assert q.locator('.kit-card').count()==5
 b.close()
 print('백업 다운로드·복원, 오프라인 앱 셸·아이콘, 저장 실패 알림 및 현재 화면 유지: 통과')
