"""Exercise recovery with an actual closed page and local files, never user data."""
import os,zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
base=os.environ["BASE_URL"]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
 for width in (400,1400):
  ctx=b.new_context(viewport={"width":width,"height":920},color_scheme="light" if width==1400 else "dark")
  errors=[]
  ctx.on("request",lambda r:errors.append(r.method) if r.method not in ["GET","HEAD"] else None)
  def open_page(mode):
   q=ctx.new_page()
   q.set_default_timeout(12000)
   q.on("pageerror",lambda e:errors.append(str(e)))
   q.goto(base+"#/tools/"+mode)
   return q
  def click(n):
   q.get_by_role("button",name=n,exact=True).click()
  def shot(n):
   assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
   if art:=os.getenv("CAPTURE_DIR"):
    q.mouse.move(1,1)
    q.screenshot(path=Path(art)/f"{n}-{width}.jpg",quality=94)
  def output():
   q.locator(".mp-downloads a").first.wait_for()
  q=open_page("text")
  q.get_by_label("원문",exact=True).fill("private  note")
  assert not q.evaluate("localStorage.getItem('minopack:workspace:restore:v1')")
  q.locator(".desk-actions button").last.click()
  click("자동 복구 켜기")
  q.get_by_text("자동 복구 켜짐",exact=True).wait_for()
  click("패널 닫기")
  click("QR로 만들기")
  output()
  shot("tabs")
  click("이전 작업으로")
  assert q.get_by_label("원문",exact=True).input_value()=="private  note"
  q.goto(base+"#/tools/image")
  q.locator(".mp-drop input").set_input_files('public/seoul.webp')
  output()
  if width==400:
   click("작업 설정으로 이동")
   q.locator("#mp-properties:popover-open").wait_for()
   shot("panel")
   click("넓히기")
   assert q.locator("#mp-properties").get_attribute("data-tall")=="true"
   click("줄이기")
   click("작업으로")
  click("파일")
  click("현재 상태 보관")
  click("패널 닫기")
  click("사진 회전")
  output()
  click("변경 기록")
  shot("history")
  click("1. 작업 시작")
  output()
  click("다시 실행")
  output()
  click("파일")
  shot("files")
  with q.expect_download() as d:click("선택한 2개 ZIP 저장")
  with zipfile.ZipFile(d.value.path()) as z:
   files=[n for n in z.namelist() if not n.endswith("/")]
   assert len(files)==2
   assert z.read(files[0])==Path("public/seoul.webp").read_bytes()
  click("패널 닫기")
  q.locator(".desk-actions small").get_by_text("켬",exact=True).wait_for()
  q.close()
  q=open_page("image")
  output()
  def aspect():
   return q.locator(".mp-compare figure:last-child img").evaluate("async img=>{await img.decode();return img.naturalWidth/img.naturalHeight}")
  assert aspect()<1
  click("파일")
  click("작업본 복원")
  output()
  assert aspect()>1
  q.locator(".desk-tabs").get_by_text("텍스트 정리").click()
  assert q.get_by_label("원문",exact=True).input_value()=="private  note"
  q.locator(".desk-actions button").last.click()
  q.once("dialog",lambda d:d.accept())
  click("자동 복구 끄고 삭제")
  q.get_by_text("자동 복구 꺼짐",exact=True).wait_for()
  q.reload()
  assert q.get_by_label("원문",exact=True).input_value()==""
  assert not q.evaluate("JSON.stringify(localStorage).includes('private  note')")
  assert q.evaluate("""async()=>{let db=await new Promise(r=>indexedDB.open('minopack-workspace-v1').onsuccess=e=>r(e.target.result));return new Promise(r=>db.transaction('drafts').objectStore('drafts').count().onsuccess=e=>r(e.target.result))}""")==0
  assert not errors,errors
  print(width,"tabs, history, ZIP, recovery, copy, delete passed")
  ctx.close()
