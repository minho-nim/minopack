"""Exercise local-only intake, editing, desk gestures and generated downloads."""
import os, tempfile, zipfile
from pathlib import Path
from PIL import Image
import fitz
from playwright.sync_api import sync_playwright

base=os.environ['BASE_URL']
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    root=Path(tmp)
    image=root/'private-photo.png'
    Image.open("public/seoul.webp").resize((1200,900)).save(image)
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    q=browser.new_page(viewport={'width':1400,'height':940})
    q.set_default_timeout(10000)
    errors=[]
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.on('request',lambda r:errors.append(r.method) if r.method not in ('GET','HEAD') else None)
    q.route("**/api.open-meteo.com/**",lambda r:r.abort())
    def shot(name):
        assert q.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if art:=os.getenv('CAPTURE_DIR'):
            q.screenshot(path=Path(art)/(name+'.jpg'),quality=92,full_page=name not in ('editor','recommend'))
    def download(name,selector='.mp-result a'):
        with q.expect_download() as d:q.locator(selector).first.click()
        d.value.save_as(root/name)
        return root/name
    def pick(*files):
        q.goto(base+'#/tools')
        q.locator('.mp-import').wait_for()
        q.locator('input[hidden][type=file]').set_input_files(list(files))
    q.goto(base)
    q.locator('.studio-enter').wait_for()
    q.evaluate("""()=>{let d=new DataTransfer();d.setData('text/plain','private-input');
    document.body.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:d}))}""")
    q.get_by_text('QR 코드 만들기',exact=True).click()
    assert q.locator('.mp-tools textarea').input_value()=='private-input'
    code=download('qr.png')
    q.locator('textarea').fill('')
    q.locator('.mp-scanner input').set_input_files(code)
    q.wait_for_function("document.querySelector('textarea').value==='private-input'")
    q.locator(".mp-result a").first.wait_for()
    q.evaluate("""async()=>{
        const img=new Image();
        img.src=URL.createObjectURL(document.querySelector('.mp-scanner input').files[0]||await (await fetch(document.querySelector('.mp-result a').href)).blob());
        await img.decode();
        navigator.mediaDevices.getUserMedia=async()=>{
            const c=document.createElement('canvas'); c.width=c.height=512;
            const ctx=c.getContext('2d');
            window.testStream=c.captureStream(10);
            ctx.drawImage(img,0,0,512,512);
            return window.testStream;
        };
    }""")
    q.get_by_role('button',name='카메라',exact=True).click()
    q.wait_for_function("window.testStream?.getTracks()[0].readyState==='ended'")
    q.get_by_text('QR 코드를 읽었어요.',exact=True).wait_for()
    print('QR photo, simulated video and paste OK')
    q.goto(base)
    q.locator('.studio-enter').click()
    q.locator('body.at-desk').wait_for()
    q.get_by_label('작업실 도구',exact=True).click()
    with q.expect_file_chooser() as chooser:q.get_by_label('파일 가져오기',exact=True).click()
    chooser.value.set_files(image)
    stage=q.locator('.mp-stage button').first
    stage.hover()
    q.mouse.down()
    box=q.locator('.desk-screen').bounding_box()
    q.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2,steps=10)
    q.mouse.up()
    q.locator('.mp-intake').wait_for()
    q.locator('.mp-intake').get_by_text('이미지 편집·압축',exact=True).click()
    q.get_by_text('프리셋',exact=True).click()
    q.get_by_text('증명사진 7:9',exact=True).first.click()
    q.get_by_text('현재 설정 저장 · 1').click()
    q.get_by_text('자르기 · 회전 · 모자이크 · 워터마크').click()
    q.get_by_text('오른쪽 90°').click()
    q.get_by_label('워터마크',exact=True).fill('private-stamp')
    q.get_by_label('모자이크 영역').select_option('middle')
    assert Image.open(download('editor.jpg')).size==(413,531)
    q.evaluate('window.scrollTo(0,0)')
    for _ in range(3):q.get_by_text('오른쪽 90°').click()
    q.locator('.mp-result a').first.wait_for()
    shot('editor')
    print('desk, edits OK')
    pick(image)
    q.get_by_text('압축 후 PDF로 묶기').click()
    first=download('photo.pdf')
    pick(image,first)
    q.locator('.mp-intake').wait_for()
    shot('recommend')
    q.get_by_text('사진 압축 → PDF 변환 → 병합').click()
    q.get_by_label('쪽 번호 넣기').check()
    combined=download('combined.pdf')
    with fitz.open(combined) as doc:
        assert [page.get_text().strip() for page in doc]==['1','2']
    q.locator('.mp-paper canvas').first.wait_for()
    shot('workflow')
    q.set_viewport_size({'width':400,'height':844})
    shot('workflow-mobile')
    print('workflow and numbers OK')
    pick(combined)
    q.get_by_text('PDF 편집·압축').click()
    q.get_by_label('PDF 압축',exact=True).check()
    compact=download('compact.pdf')
    assert compact.stat().st_size<combined.stat().st_size
    q.get_by_text("삽입 이미지 추출",exact=True).click()
    with zipfile.ZipFile(download('extract.zip','.mp-action')) as z:
        assert len(z.namelist())==2
        assert Image.open(z.open(z.namelist()[0])).size==(1200,900)
    assert 'private-' not in q.evaluate('JSON.stringify(localStorage)')
    q.goto(base)
    q.locator('.studio-enter').wait_for()
    q.evaluate("""()=>{let d=new DataTransfer();d.items.add(new File(['x'],'unsupported.bin'));
    document.body.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:d}))}""")
    q.locator('.mp-intake[open]').wait_for()
    assert q.locator('.mp-intake>button').count()==0
    q.keyboard.press('Escape')
    q.locator('.mp-intake').wait_for(state="hidden")
    assert not errors, errors
    print('compression, PNG extraction, privacy, unsupported drop and Esc OK')
