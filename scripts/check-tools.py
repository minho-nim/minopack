"""Browser checks for local conversions. Requires Playwright, Pillow, openpyxl and PyMuPDF."""
import os, tempfile, zipfile
from pathlib import Path
from PIL import Image
import openpyxl, fitz
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    root=Path(tmp)
    photo=root/"사진.png"
    Image.new("RGB",(500,200),"teal").save(photo)
    book=openpyxl.Workbook()
    book.active.append(["미노팩","품목","수량"])
    for i in range(80):
        book.active.append([i,"테스트",32])
    book.save(root/"표.xlsx")
    b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    q=b.new_page(viewport={"width":400,"height":844})
    q.set_default_timeout(15000)
    errors=[]
    q.on("pageerror",lambda e:errors.append(str(e)))
    q.route("**/api.open-meteo.com/**",lambda r:r.abort())
    def visit(mode,*files):
        q.goto(os.environ["BASE_URL"]+"#/tools/"+mode)
        q.locator(".mp-tools").wait_for()
        if files:q.locator("input[type=file]").set_input_files(list(files))
        assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
    def shot(name):
        if path:=os.getenv("CAPTURE_DIR"):q.screenshot(path=Path(path)/(name+".jpg"),quality=93,full_page=True)
    def convert(name):
        q.locator(".mp-result a,[role=alert]").first.wait_for()
        assert not q.locator("[role=alert]").count(),q.locator("section").inner_text()
        with q.expect_download() as d:q.locator(".mp-result a").first.click()
        out=root/name
        d.value.save_as(out)
        print(name,out.stat().st_size)
        return out
    visit("image")
    shot("phone")
    q.locator("input[type=file]").set_input_files(photo)
    q.locator("input[type=number]").fill("210")
    assert Image.open(convert("a.jpg")).size==(210,84)
    large=root/"한강.png"
    Image.open("public/seoul.webp").resize((1200,800)).save(large)
    q.locator(".mp-file button").last.click()
    q.locator("input[type=number]").fill("")
    visit("image",large)
    q.get_by_label("장당 목표 용량").select_option("100")
    limited=convert("limit.jpg")
    assert limited.stat().st_size<=100*1024 and Image.open(limited).size==(1200,800)
    shot("limit")
    portrait=root/"세로.png"
    Image.new("RGB",(200,500),"navy").save(portrait)
    visit("photos",photo,portrait)
    photos=convert("photos.pdf")
    assert [p.rect.width for p in fitz.open(photos)]==[842,595]
    q.get_by_label("용지 방향").select_option("portrait")
    assert [p.rect.width for p in fitz.open(convert("portrait.pdf"))]==[595,595]
    visit("merge",photos,photos)
    merged=convert("merged.pdf")
    assert len(fitz.open(merged))==4
    q.get_by_label("1번 파일 포함할 쪽").fill("1")
    q.get_by_label("2번 파일 포함할 쪽").fill("2")
    q.locator(".mp-file").last.get_by_role("button",name="photos.pdf 위로").click()
    assert [p.rect.width for p in fitz.open(convert("selection.pdf"))]==[595,842]
    shot("ranges")
    visit("split",merged)
    q.locator(".mp-settings input[type=text]").fill("7")
    q.locator("[role=alert]").wait_for()
    q.locator(".mp-settings input[type=text]").fill("2-3")
    assert len(fitz.open(convert("split.pdf")))==2
    q.get_by_label("출력 형식").select_option("separate")
    with zipfile.ZipFile(convert("pages.zip")) as z:
        assert z.namelist()==["001.pdf","002.pdf"]
        assert [fitz.open(stream=z.read(n),filetype="pdf")[0].rect.width for n in z.namelist()]==[595,842]
    visit("qr")
    q.locator("textarea").fill("미노팩")
    assert Image.open(convert("qr.png")).size==(1024,1024)
    q.get_by_label("이미지 크기").select_option("512")
    q.get_by_text("QR 복원 설정",exact=True).click()
    q.get_by_label("오류 복원 수준").select_option("H")
    assert Image.open(convert("small.png")).size==(512,512)
    with q.expect_download() as d:q.locator(".mp-result a").last.click()
    assert "<svg" in d.value.path().read_text()
    shot("qr")
    visit("text")
    q.locator("textarea").first.fill("미노팩\n 미노팩 ")
    q.locator("input[type=checkbox]").last.check()
    assert q.locator("textarea").last.input_value()=="미노팩"
    q.locator("textarea").first.fill("미노팩  1\n\n미노팩 1\n미노팩 2")
    q.get_by_text("찾아 바꾸기",exact=True).click()
    q.get_by_label("찾을 말").fill("미노팩")
    q.get_by_label("바꿀 말").fill("도구")
    q.get_by_label("빈 줄 제거").check()
    assert convert("clean.txt").read_text()=="도구 1\n도구 2"
    shot("text")
    q.set_viewport_size({"width":1400,"height":900})
    visit("xlsx-to-pdf",root/"표.xlsx")
    q.get_by_label("첫 행을 페이지마다").check()
    doc=fitz.open(convert("sheet.pdf"))
    assert len(doc)>1
    from PIL import ImageChops
    def header(page):
        pix=page.get_pixmap()
        return Image.frombytes("RGB",(pix.width,pix.height),pix.samples).crop((30,58,560,66))
    assert max(x[1] for x in ImageChops.difference(header(doc[0]),header(doc[1])).getextrema())<20
    q.locator(".mp-paper canvas").wait_for()
    shot("excel")
    if path:=os.getenv("CAPTURE_DIR"):doc[0].get_pixmap().save(str(Path(path)/"sheet.png"))
    q.get_by_text("전체 앱",exact=True).click()
    q.get_by_role("button",name="간편 도구",exact=True).click()
    assert q.locator(".catalog-row").count()==9
    shot("catalog")
    q.set_viewport_size({"width":400,"height":844})
    q.locator(".mp-mobile-tabs button").last.click()
    q.wait_for_timeout(500)
    shot("catalog-mobile")
    assert q.locator(".catalog-row").count()==9
    assert not errors,errors
    b.close()
