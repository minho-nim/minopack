"""Run the tools offline on a previously cached build. Dependencies as in check-tools.py."""
import os, tempfile, zipfile, io
from pathlib import Path
import openpyxl, fitz
from PIL import Image
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    root=Path(tmp)
    base=os.environ["BASE_URL"]
    art=os.getenv("CAPTURE_DIR")
    photo=root/"한강-private.png"
    Image.open("public/seoul.webp").resize((900,600)).save(photo)
    b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    q=b.new_page(viewport={"width":1400,"height":900})
    q.set_default_timeout(15000)
    errors=[]
    q.on("pageerror",lambda e:errors.append(str(e)))
    q.on("console",lambda msg:print(msg.location, msg.text[:120]) if msg.type=="error" else None)
    q.route("**/api.open-meteo.com/**",lambda r:r.fulfill(json={}))
    q.goto(base,wait_until="domcontentloaded")
    q.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    q.wait_for_function("navigator.serviceWorker.controller !== null")
    q.context.set_offline(True)
    q.goto(base+"#/tools/image")
    q.locator(".mp-drop").wait_for()
    requests=[]
    q.on("request",lambda r:requests.append((r.method,r.url)))
    def shot(name):
        if art:q.screenshot(path=Path(art)/(name+".jpg"),quality=95,full_page=True)
    def result():
        q.locator(".mp-result a").wait_for()
        with q.expect_download() as d:q.locator(".mp-result a").click()
        return d.value.path()
    def send(label):
        q.get_by_role("button",name=label,exact=True).click()
        q.locator(".mp-result a").wait_for(state="hidden")
    def files(*items):
        q.locator("input[type=file]").set_input_files(list(items))
    files(photo,photo)
    q.locator("input[type=number]").fill("640")
    with zipfile.ZipFile(result()) as z:
        assert len(set(z.namelist()))==2
        for file in z.namelist():assert Image.open(io.BytesIO(z.read(file))).width==640
    shot("batch")
    send("변환한 사진을 PDF로")
    pdf=result()
    assert len(fitz.open(pdf))==2
    q.locator(".mp-paper canvas").wait_for()
    send("다른 PDF와 합치기")
    other=root/"two.pdf"
    other.write_bytes(pdf.read_bytes())
    files(other)
    merged=result()
    assert len(fitz.open(merged))==4
    send("페이지 편집하기")
    q.locator(".mp-thumbs canvas").last.wait_for()
    q.get_by_text("회전",exact=True).click()
    q.get_by_text("뒤로",exact=True).click()
    q.get_by_role("button",name="4쪽",exact=True).click()
    q.locator(".mp-actions button").last.click()
    edited=fitz.open(result())
    assert [page.rotation for page in edited]==[0,90,0]
    q.set_viewport_size({"width":400,"height":844})
    shot("editor")
    assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
    q.goto(base+"#/tools/xlsx-to-pdf")
    book=openpyxl.Workbook()
    book.active.append(["비공개","항목","진행률"])
    book.active.append([100,"출시",0.75])
    book.active["C2"].number_format="0%"
    book.save(root/"test.xlsx")
    files(root/"test.xlsx")
    q.locator(".mp-settings input[type=text]").fill("B1:C2")
    q.get_by_label("용지 방향").select_option("landscape")
    q.get_by_label("여백").select_option("20")
    out=fitz.open(result())
    assert out[0].rect.width==842
    assert abs(out[0].get_image_info()[0]["bbox"][0]-20*72/25.4)<2
    q.locator(".mp-paper canvas").wait_for()
    q.get_by_text("확대 보기",exact=True).click()
    assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
    shot("sheet")
    assert not errors,errors
    assert all(method=="GET" and (url.startswith(base+"assets/") or url==base+"icons/minopack.svg" or url.startswith("blob:")) and "?" not in url for method,url in requests),requests
    assert "private" not in q.evaluate("JSON.stringify(localStorage)")
    print("Offline ZIP, handoff, PDF editor, print settings and local requests passed")
    b.close()
