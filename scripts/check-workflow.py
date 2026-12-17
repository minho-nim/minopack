"""Check file intake outside the picker, pending edits and named exports."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in (400,1400,360):
  q=browser.new_page(viewport=dict(width=width,height=860))
  q.set_default_timeout(8000)
  errors=[]
  q.on("pageerror",lambda e:errors.append(str(e)))
  q.on("request",lambda r:errors.append(r.method) if r.method not in ["GET","HEAD"] else None)
  def go(mode):
   q.goto(os.environ['BASE_URL']+"#/tools/"+mode)
   q.locator('.mp-work').wait_for()
  def click(n):q.get_by_role("button",name=n,exact=True).click()
  def shot(n):
   q.wait_for_timeout(150)
   assert q.evaluate("document.documentElement.scrollWidth<=innerWidth"),n
   if path:=os.getenv("CAPTURE_DIR"):
    q.screenshot(path=Path(path)/f"{n}{width}.jpg",quality=94)
  def give(event):
   q.evaluate("""async type=>{
    const dt=new DataTransfer()
    dt.items.add(new File([await (await fetch('seoul.webp')).blob()],type+'.webp',{type:'image/webp'}))
    document.body.dispatchEvent(type==='paste'?new ClipboardEvent(type,{clipboardData:dt,bubbles:true}):new DragEvent(type,{dataTransfer:dt,bubbles:true}))
   }""",event)
  go("image")
  shot('start')
  with q.expect_file_chooser():q.keyboard.press("Control+o")
  give('drop')
  save=q.locator('.mp-result a')
  save.wait_for()
  shot('opened')
  click('색 보정')
  q.locator(".filter-strip img").first.wait_for()
  click('필름')
  give('paste')
  assert not save.count()
  click("적용")
  save.wait_for()
  give("paste")
  save.wait_for()
  assert q.locator(".mp-file").count()==2
  shot('batch')
  grips=q.locator('.mp-grip')
  grips.first.evaluate("el=>el.scrollIntoView({block:'center'})")
  a,b=[grips.nth(i).bounding_box() for i in (0,1)]
  q.mouse.move(a['x']+10,a['y']+12);q.mouse.down()
  q.mouse.move(b['x']+10,b['y']+12,steps=10);q.mouse.up()
  assert 'paste.webp' in q.locator('.mp-file').first.inner_text()
  assert q.locator(".mp-name[aria-pressed=true]").inner_text()=="drop.webp"
  save.wait_for()
  q.get_by_label('저장 파일 이름').fill('한강 사진')
  q.evaluate("scrollTo(0,document.body.scrollHeight)")
  q.wait_for_timeout(300)
  assert save.bounding_box()['y']>=0,save.bounding_box()
  with q.expect_download() as d:q.keyboard.press('Control+s')
  assert d.value.suggested_filename=="한강 사진.zip",d.value.suggested_filename
  go("text")
  q.evaluate("""()=>{const dt=new DataTransfer();dt.setData('text/plain','abc def');document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))}""")
  save.wait_for()
  assert q.get_by_label("원문",exact=True).input_value()=="abc def"
  q.once("dialog",lambda d:d.accept())
  q.locator(".mp-open-text input").set_input_files(dict(name="note.txt",mimeType="text/plain",buffer=b"hello  minopack"))
  q.wait_for_function("document.querySelector('textarea').value==='hello  minopack'")
  assert not errors,errors
  print(width,"intake, shortcut, edit guard, export OK")
  q.close()
