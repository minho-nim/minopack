"""Browser checks for local conversions. Requires Playwright, Pillow, openpyxl and PyMuPDF."""
import os, tempfile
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
    q.set_default_timeout(5000)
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
        q.locator(".mp-cta").click()
        q.locator(".mp-result a,[role=alert]").first.wait_for()
        assert not q.locator("[role=alert]").count(),q.locator("section").inner_text()
        with q.expect_download() as d:q.locator(".mp-result a").click()
        out=root/name
        d.value.save_as(out)
        print(name,out.stat().st_size)
        return out
    visit("image")
    shot("phone")
    q.locator("input[type=file]").set_input_files(photo)
    q.locator("input[type=number]").fill("210")
    assert Image.open(convert("a.jpg")).size==(210,84)
    visit("photos",photo,photo)
    photos=convert("photos.pdf")
    assert len(fitz.open(photos))==2
    visit("merge",photos,photos)
    merged=convert("merged.pdf")
    assert len(fitz.open(merged))==4
    visit("split",merged)
    q.locator("input[type=text]").fill("7")
    q.locator(".mp-cta").click()
    q.locator("[role=alert]").wait_for()
    q.locator("input[type=text]").fill("2-3")
    assert len(fitz.open(convert("split.pdf")))==2
    visit("qr")
    q.locator("textarea").fill("미노팩")
    assert Image.open(convert("qr.png")).size==(1024,1024)
    visit("text")
    q.locator("textarea").first.fill("미노팩\n 미노팩 ")
    q.locator("input[type=checkbox]").last.check()
    assert q.locator("textarea").last.input_value()=="미노팩"
    q.set_viewport_size({"width":1400,"height":900})
    visit("xlsx-to-pdf",root/"표.xlsx")
    doc=fitz.open(convert("sheet.pdf"))
    assert len(doc)>1
    shot("excel")
    if path:=os.getenv("CAPTURE_DIR"):doc[0].get_pixmap().save(str(Path(path)/"sheet.png"))
    q.get_by_text("전체 앱",exact=True).click()
    q.get_by_role("button",name="간편 도구",exact=True).click()
    assert q.locator(".catalog-row").count()==7
    shot("catalog")
    q.set_viewport_size({"width":400,"height":844})
    q.locator(".mp-mobile-tabs button").last.click()
    q.wait_for_timeout(500)
    shot("catalog-mobile")
    assert q.locator(".catalog-row").count()==7
    assert not errors,errors
    b.close()
