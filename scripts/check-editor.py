"""Verify the image editor on narrow and wide screens using only generated samples."""
from pathlib import Path
import os, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page()
    page.set_default_timeout(15000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    def button(name):
        return page.get_by_role('button',name=name,exact=True)
    def snap(name):
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if folder:=os.getenv('CAPTURE_DIR'):
            page.mouse.move(0,0)
            page.evaluate('scrollTo(0,0)')
            page.screenshot(path=Path(folder)/f'{w}-{name}.jpg',quality=94)
    def drag(x,y,u,v):
        b=page.locator('.mp-sheet svg').bounding_box()
        page.mouse.move(b['x']+x*b['width'],b['y']+y*b['height'])
        page.mouse.down()
        page.mouse.move(b['x']+u*b['width'],b['y']+v*b['height'],steps=12)
        page.mouse.up()
    sample=Path(tmp)/'한강 풍경.jpg'
    Image.open('public/seoul.webp').resize((1000,600)).save(sample,quality=95)
    for w,h in [(400,844),(1400,900)]:
        page.set_viewport_size({'width':w,'height':h})
        page.goto(os.environ['BASE_URL']+'#/tools/image')
        page.reload()
        page.locator('.mp-drop input').set_input_files(dict(name='bad.png',mimeType='image/png',buffer=b'bad'))
        alert=page.get_by_role('alert')
        alert.wait_for()
        snap('retry')
        assert alert.bounding_box()['y']<h
        with page.expect_file_chooser() as picker:button('다른 파일 선택').click()
        picker.value.set_files(sample)
        save=page.locator('.mp-result a')
        save.wait_for()
        assert not alert.count()
        snap('result')
        b=save.bounding_box()
        assert b['y']+b['height']<=h
        button('자르기').click()
        page.wait_for_function("document.querySelector('.mp-sheet img')?.naturalWidth")
        drag(.1,.1,.7,.7)
        drag(.4,.4,.5,.5)
        drag(.8,.8,.9,.9)
        assert save.count()==0
        snap('region')
        button('적용').click()
        with page.expect_download() as d:save.click()
        cut=Image.open(d.value.path())
        assert abs(cut.width-700)<6 and abs(cut.height-420)<6,cut.size
        button('모자이크').click()
        button('취소').click()
        save.wait_for()
        button('사진 회전').click()
        with page.expect_download() as d:save.click()
        assert Image.open(d.value.path()).size==(cut.height,cut.width)
        button('되돌리기').click()
        save.wait_for()
        print(w,'save at',round(b['y']),'px, crop',cut.size,'OK')
    assert not errors,errors
