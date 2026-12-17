"""Round trip the image project and test the canvas handles on a built app."""
import os,tempfile
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
with sync_playwright() as p,tempfile.TemporaryDirectory() as d:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in (400,1400):
  q=b.new_page(viewport=dict(width=width,height=1000))
  q.set_default_timeout(12000)
  errors=[]
  q.on("pageerror",lambda e:errors.append(str(e)))
  q.on("request",lambda r:errors.append(r.url) if r.method not in ['GET','HEAD'] else None)
  q.goto(os.environ["BASE_URL"]+"#/tools/image")
  def button(n):return q.get_by_role("button",name=n,exact=True)
  def click(n):button(n).click()
  def shot(n):
   q.mouse.move(0,0)
   q.evaluate("window.scrollTo(0,0)")
   q.wait_for_timeout(200)
   assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
   if out:=os.environ.get('CAPTURE_DIR'):q.screenshot(path=Path(out)/f"{n}{width}.jpg",full_page=True,quality=94)
  def drag(x,y,u,v):
   q.mouse.move(x,y)
   q.mouse.down()
   q.mouse.move(u,v,steps=14)
   q.mouse.up()
  def png():
   click("적용")
   with q.expect_download() as save:q.locator(".mp-downloads a").first.click()
   return Image.open(save.value.path()).convert("RGBA")
  q.locator(".mp-drop input").set_input_files(dict(name="bad.mino",mimeType="application/octet-stream",buffer=b"bad"))
  q.get_by_role("alert").wait_for()
  click("예제로 미리보기")
  q.get_by_label("저장 형식").select_option("png")
  q.locator(".mp-downloads a").wait_for()
  click("레이어")
  c=q.locator(".ly canvas")
  c.wait_for()
  click("사각형")
  q.get_by_label("레이어 색").fill("#11354f")
  q.get_by_label("불투명도").fill("85")
  c.scroll_into_view_if_needed()
  q.wait_for_timeout(200)
  box=c.bounding_box()
  w,h=box['width'],box['height']
  x=box['x']+w/2
  y=box['y']+h/2
  drag(x+.18*w+4,y+.11*h+4,x+.235*w+4,y+.14*h+4)
  scale=int(q.get_by_label("레이어 크기").input_value())
  assert scale>110,scale
  a=h*.11*scale/100+29
  drag(x,y-a,x+a*.5,y-a*.866)
  angle=int(q.get_by_label("레이어 회전").input_value())
  assert 25<angle<35,angle
  q.get_by_label("레이어 회전").fill("0")
  drag(x,y,x+4,y+2)
  click("텍스트")
  q.get_by_label("텍스트 내용").fill("서울의 오후")
  q.get_by_label("글꼴").select_option("serif")
  click("그림자")
  click("외곽선")
  click("레이어 복제")
  click("레이어 삭제")
  q.get_by_label("사각형 그룹 선택").check()
  click("묶기")
  q.get_by_label("레이어 회전").fill("-8")
  shot("project")
  click("풀기")
  grip=button("서울의 오후 순서 끌기")
  grip.evaluate("el => el.scrollIntoView({block: 'center',behavior: 'instant'})")
  start=grip.bounding_box()
  target=button("사각형 순서 끌기").bounding_box()
  drag(start['x']+14,start['y']+20,target['x']+14,target['y']+18)
  assert '사각형' in q.locator('.ly-row').first.inner_text()
  click("레이어 위로")
  with q.expect_download() as save:click(".mino 파일로 저장")
  path=Path(d)/"saved.mino"
  save.value.save_as(path)
  original=png()
  q.reload()
  with q.expect_file_chooser() as picker:click("프로젝트 열기 (.mino)")
  picker.value.set_files(path)
  c.wait_for()
  assert q.get_by_label("텍스트 내용").input_value()=="서울의 오후"
  assert q.get_by_label("글꼴").input_value()=="serif"
  assert q.get_by_label("레이어 회전").input_value()=="-8"
  assert all(channel.getbbox() is None for channel in ImageChops.difference(original,png()).split())
  assert not errors,errors
  print(width,scale,angle,"handles, text, grouping, drag, project round trip OK")
  q.close()
