"""Test tool discovery, theme, session-only edits and persisted output options."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
base=os.environ['BASE_URL']
art=os.getenv('CAPTURE_DIR')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    q=browser.new_page(viewport={'width':1400,'height':920})
    q.set_default_timeout(25000)
    errors=[]
    q.on('pageerror',lambda e:errors.append(str(e)))
    def shot(name):
        assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if art:q.screenshot(path=Path(art)/(name+'.jpg'),quality=94,full_page=True)
    def click(label):
        q.get_by_role("button",name=label,exact=True).click()
    q.goto(base+'#/tools')
    q.locator('.mp-gallery a').first.wait_for()
    assert q.locator('.mp-gallery a').count()==11
    q.evaluate('document.fonts.ready')
    shot('home')
    q.set_viewport_size({'width':400,'height':844})
    shot('home-mobile')
    q.get_by_label('간편 도구 검색').fill('없음zzz')
    click('전체 보기')
    q.get_by_label('도구 화면 테마').select_option('dark')
    q.set_viewport_size({'width':400,'height':844})
    for btn in q.locator('.mp-row button:not([aria-pressed])').all():
        btn.click()
        q.wait_for_function("document.querySelector('.mp-sample img')?.naturalWidth && document.querySelector('.mp-sample img').src.endsWith('-dark.jpg')")
        q.keyboard.press('Escape')
        q.locator('.mp-sample img').wait_for(state='detached')
    shot('home-night')
    q.get_by_label('간편 도구 검색').fill('pdf 회전')
    q.locator('.mp-gallery a').click()
    click('예제로 미리보기')
    q.locator('.mp-thumbs canvas').last.wait_for()
    q.locator('.mp-actions button').last.click()
    assert q.locator('.mp-thumbs button').count()==2
    click('되돌리기')
    assert q.locator('.mp-thumbs button').count()==3
    click('다시 실행')
    assert q.locator('.mp-thumbs button').count()==2
    q.locator('.mp-result a').wait_for()
    shot('split-night')
    q.goto(base+'#/tools/qr')
    q.locator('textarea').fill('private-workspace-123')
    q.get_by_label('이미지 크기').select_option('512')
    click('되돌리기')
    assert q.get_by_label('이미지 크기').input_value()=='1024'
    click('다시 실행')
    q.reload()
    assert q.get_by_label('이미지 크기').input_value()=='512'
    assert q.locator('textarea').input_value()==''
    assert 'private-workspace' not in q.evaluate('JSON.stringify(localStorage)')
    assert q.locator('.mp-tools').get_attribute('data-dark')=='true'
    q.get_by_label('도구 화면 테마').select_option('system')
    q.emulate_media(color_scheme='light')
    q.locator('.mp-tools[data-dark=false]').wait_for()
    assert not errors,errors
    print('gallery, history, persistence, privacy and theme passed')
    browser.close()
