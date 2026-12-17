"""Test local project storage, shortcuts and touch navigation in Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in (400,1400):
  q=b.new_page(viewport=dict(width=width,height=900),has_touch=True)
  q.set_default_timeout(5000)
  errors=[]
  q.on("pageerror",lambda e:errors.append(str(e)))
  q.on("request",lambda r:errors.append(r.url) if r.method not in ['GET','HEAD'] else None)
  q.goto(os.environ["BASE_URL"]+"#/tools/image")
  def button(n):return q.get_by_role("button",name=n,exact=True)
  def click(n):button(n).click()
  def shot(n):
   q.wait_for_timeout(250)
   if out:=os.environ.get('CAPTURE_DIR'):q.screenshot(path=Path(out)/f"{n}{width}.jpg",quality=93)
  q.get_by_text("다른 방법으로 열기").click() if q.get_by_text("다른 방법으로 열기").is_visible() else None; click("보관함에서 열기")
  q.get_by_text("아직 보관한",exact=False).wait_for()
  click("보관함 닫기")
  click("예제로 미리보기")
  click("레이어")
  c=q.locator(".ly canvas")
  c.wait_for()
  click("텍스트")
  q.get_by_label("텍스트 내용").fill("한강의 여백")
  q.keyboard.press("ArrowLeft")
  q.keyboard.press("Tab")
  button("텍스트").focus()
  q.keyboard.press("Control+d")
  assert q.locator(".ly-row").count()==3
  q.keyboard.press("Delete")
  assert q.locator(".ly-row").count()==2
  q.keyboard.press("ArrowRight")
  q.keyboard.press("f")
  q.locator(".ly-screen[open]").wait_for()
  shot("full")
  assert q.locator(".mp-viewport").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
  client=q.context.new_cdp_session(q)
  box=c.bounding_box()
  x,y=box["x"]+box["width"]/2,box["y"]+box["height"]/2
  before=c.evaluate("c=>c.toDataURL()")
  def send(kind,points):
   client.send("Input.dispatchTouchEvent",dict(type="touch"+kind,touchPoints=[dict(x=x+dx,y=y+dy,id=i) for i,(dx,dy) in enumerate(points)]))
   q.wait_for_timeout(90)
  send("Start",[(-40,0)])
  send("Start",[(-40,0),(40,0)])
  send("Move",[(-80,10),(80,10)])
  send("Move",[(-60,20),(100,20)])
  send("End",[])
  print(width,c.evaluate("e=>e.style.transform"))
  assert button("화면 배율 초기화").inner_text()=="200%"
  click("화면 배율 초기화")
  q.wait_for_timeout(150)
  assert before==c.evaluate("c=>c.toDataURL()")
  q.keyboard.press("Escape")
  q.locator(".ly-screen[open]").wait_for(state="hidden")
  click("보관함에 넣기")
  q.get_by_label("프로젝트 이름").fill("한강의 여백")
  click("새로 보관")
  q.locator(".ly-item").wait_for()
  assert button("새로 보관").evaluate("e=>getComputedStyle(e).backgroundColor")== "rgb(23, 91, 96)"
  shot("library")
  click("보관함 닫기")
  q.reload()
  q.get_by_text("다른 방법으로 열기").click() if q.get_by_text("다른 방법으로 열기").is_visible() else None; click("보관함에서 열기")
  shot("open")
  click("열기")
  c.wait_for()
  assert q.get_by_label("텍스트 내용").input_value()=="한강의 여백"
  click("전체 화면")
  click("적용")
  q.locator(".ly-screen[open]").wait_for(state="hidden")
  q.reload()
  q.get_by_text("다른 방법으로 열기").click() if q.get_by_text("다른 방법으로 열기").is_visible() else None; click("보관함에서 열기")
  q.once("dialog",lambda d:d.accept())
  click("한강의 여백 삭제")
  q.get_by_text("아직 보관한",exact=False).wait_for()
  assert not errors,errors
  print(width,"OK")
  q.close()
