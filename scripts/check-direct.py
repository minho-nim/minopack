"""Local Chromium checks. Optional HEIC_SAMPLE points to a test photo."""
import os,tempfile,zipfile
from pathlib import Path
from PIL import Image, ImageDraw
import fitz
from playwright.sync_api import sync_playwright
with sync_playwright() as p,tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    q=b.new_page(viewport={'width':1400,'height':940})
    q.set_default_timeout(13000)
    issues=[]
    q.on('pageerror',lambda e:issues.append(str(e)))
    q.on('request',lambda r:issues.append(r.method) if r.method not in ['GET','HEAD'] else None)
    def visit(tool):
        q.goto(os.environ['BASE_URL']+'#/tools/'+tool)
        q.locator('.mp-tools[data-mode="'+tool+'"]').wait_for()
    def click(label):
        q.get_by_text(label,exact=True).first.click()
    def download(name):
        with q.expect_download() as d:q.locator('.mp-result a').first.click()
        d.value.save_as(root/name)
        return root/name
    def shot(name):
        assert q.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if art:=os.getenv('CAPTURE_DIR'):q.screenshot(path=Path(art)/(name+'.jpg'),quality=92,full_page=True)
    def drag(sel,x,y,a,b):
        box=q.locator(sel).first.bounding_box()
        q.mouse.move(box['x']+x*box['width'],box['y']+y*box['height'])
        q.mouse.down()
        q.mouse.move(box['x']+a*box['width'],box['y']+b*box['height'],steps=12)
        q.mouse.up()
    def upload(path):q.locator('.mp-drop input').set_input_files(path)
    visit('image')
    if f:=os.getenv('HEIC_SAMPLE'):
        upload(f)
        assert Image.open(download('first.jpg')).format=='JPEG'
        print('HEIC OK')
        q.get_by_label('작업 메뉴').first.click();click('작업 비우기')
    photo=root/'private-45.jpg'
    im=Image.open('public/seoul.webp').convert('RGB').resize((1000,600))
    exif=Image.Exif();exif[271]='Test device'
    im.save(photo,exif=exif)
    upload(photo)
    click('사진 정보 확인 · EXIF 제거')
    q.get_by_text('원본에 포함된 정보',exact=False).wait_for()
    assert 271 not in Image.open(download('clean.jpg')).getexif()
    click('자르기')
    q.locator('.mp-sheet svg').wait_for()
    drag('.mp-sheet svg',.1,.1,.8,.9)
    shot('crop')
    click('적용')
    out=Image.open(download('cut.jpg'))
    assert abs(out.width-700)<5 and abs(out.height-480)<5,out.size
    click('모자이크')
    q.locator('.mp-sheet svg').wait_for()
    drag('.mp-sheet svg',.25,.55,.72,.8)
    click('적용')
    assert download('mask.jpg').read_bytes()!=(root/'cut.jpg').read_bytes()
    click('비교')
    q.get_by_label('원본과 결과 경계').fill('38')
    shot('wipe')
    click('결과')
    q.get_by_label('편집 후 A4 PDF로 묶기').check()
    q.get_by_label('쪽 번호 넣기').check()
    click('프리셋')
    click('현재 설정 저장 · 1')
    assert fitz.open(download('workflow.pdf'))[0].get_text().strip()=='1'
    visit('split')
    visit('image')
    click('이전 파일 1개 이어서 열기')
    click('프리셋')
    q.get_by_text('내 설정 1',exact=False).first.click()
    assert q.get_by_label('편집 후 A4 PDF로 묶기').is_checked()
    assert 'private-45' not in q.evaluate('JSON.stringify(localStorage)')
    print('EXIF, region, slider, recipe, resume OK')
    q.get_by_label('작업 메뉴').first.click();click('작업 비우기')
    paper=Image.new('RGB',(900,600),'#153749')
    draw=ImageDraw.Draw(paper)
    draw.polygon([(180,50),(775,110),(830,540),(60,520)],fill='white')
    draw.text((220,140),'MINOPACK',fill='#184756',font_size=44)
    for i in range(6):draw.line((210-i*6,230+i*38,685+i*5,249+i*36),fill='#a3b8c3',width=7)
    paper.save(root/'doc.jpg')
    with q.expect_file_chooser() as chooser:
        click('문서 촬영 또는 사진으로 스캔')
    chooser.value.set_files(root/'doc.jpg')
    q.wait_for_function("document.querySelector('.mp-sheet img')?.naturalWidth")
    click('문서 자동 찾기')
    q.get_by_label('흑백 보정').check()
    assert q.locator('.mp-result a').count()==0
    shot('scan')
    click('적용')
    res=Image.open(download('scan.jpg'))
    assert 750<res.width<790 and 450<res.height<510,res.size
    print('scan OK',res.size)
    shot('corrected')
    q.set_viewport_size({'width':400,'height':860})
    visit('split')
    click('예제로 미리보기')
    q.locator('.mp-thumbs canvas').last.wait_for()
    buttons=q.locator('.mp-thumbs button')
    buttons.first.hover()
    q.mouse.down()
    end=buttons.last.bounding_box()
    q.mouse.move(end['x']+10,end['y']+10,steps=12)
    q.mouse.up()
    assert q.get_by_label('저장할 페이지').input_value()=='2, 3, 1'
    q.get_by_label('출력 형식').select_option('png')
    q.get_by_label('해상도').select_option('96')
    with zipfile.ZipFile(download('pages.zip')) as z:
        assert z.namelist()==['001.png','002.png','003.png']
        assert Image.open(z.open('001.png')).format=='PNG'
    shot('pages-mobile')
    q.get_by_label('해상도').select_option('300')
    click('취소')
    click('다시 시도')
    q.locator('.mp-result a').wait_for()
    print('PDF drag, PNG export, cancel, retry OK')
    assert not issues,issues
