"""Exercise local layer compositing and compare worker and fallback responsiveness."""
import io,os
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
base=os.environ['BASE_URL']
def sample(w,h,color):
 data=io.BytesIO()
 Image.new("RGB",(w,h),color).save(data,"PNG")
 return dict(name="sample.png",mimeType="image/png",buffer=data.getvalue())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
 for width in [400,1400]:
  q=b.new_page(viewport=dict(width=width,height=1000))
  q.set_default_timeout(15000)
  errors=[]
  q.on("pageerror",lambda e:errors.append(str(e)))
  q.on("request",lambda r:errors.append(r.url) if r.method not in ['GET','HEAD'] else None)
  q.goto(base+"#/tools/image")
  def click(name):q.get_by_role('button',name=name,exact=True).click()
  def shot(name):
   assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
   if folder:=os.getenv('CAPTURE_DIR'):
    q.mouse.move(0,0)
    q.evaluate("scrollTo(0,0)")
    q.screenshot(path=Path(folder)/(name+str(width)+".jpg"),quality=94,full_page=True)
  def download():
   with q.expect_download() as d:q.locator(".mp-downloads a").first.click()
   return Image.open(d.value.path()).convert('RGBA')
  def drag(x,y,u,v):
   c=q.locator(".ly canvas")
   c.scroll_into_view_if_needed()
   box=c.bounding_box()
   q.mouse.move(box['x']+x*box['width'],box['y']+y*box['height'])
   q.mouse.down()
   q.mouse.move(box['x']+u*box['width'],box['y']+v*box['height'],steps=12)
   q.mouse.up()
  def edit():
   q.locator(".mp-downloads a").wait_for()
   click('레이어')
   q.locator('.ly canvas').wait_for()
  click("예제로 미리보기")
  q.get_by_label("저장 형식").select_option("png")
  edit()
  if width==1400:
   assert q.locator(".mp-inspector .ly-list").is_visible()
   click("설정 접기")
   q.locator(".mp-preview .ly-list").wait_for()
   click("설정 열기")
   q.locator(".mp-inspector .ly-list").wait_for()
  click("사각형")
  q.get_by_label("레이어 색").fill("#103954")
  q.get_by_label("불투명도",exact=True).fill("85")
  click("텍스트")
  q.get_by_label("텍스트 내용").fill("한강의 오후")
  q.get_by_label("레이어 크기").fill("84")
  click("레이어 아래로")
  click("레이어 위로")
  click("한강의 오후 잠금")
  assert q.get_by_label("텍스트 내용").is_disabled()
  click("한강의 오후 잠금 해제")
  click("한강의 오후 숨기기")
  click("한강의 오후 표시")
  q.wait_for_timeout(200)
  shot("type")
  click("적용")
  text=download()
  assert text.getpixel((int(text.width*.35),text.height//2))[0]<100
  edit()
  assert q.locator(".ly-row").count()==3
  click("취소")
  q.get_by_label("작업 메뉴").first.click();click("작업 비우기")
  q.locator('.mp-drop input').set_input_files(sample(800,500,"blue"))
  edit()
  click("마스크")
  drag(.1,.15,.9,.15)
  click("타원")
  q.get_by_label("레이어 색").fill("#ff0000")
  drag(.5,.5,.3,.5)
  click("브러시")
  q.get_by_label("레이어 색").fill("#00ff00")
  drag(.1,.8,.9,.8)
  click('레이어 실행 취소')
  click('레이어 다시 실행')
  q.locator(".ly input[type=file]").set_input_files(sample(80,80,"yellow"))
  q.locator(".ly-row").nth(3).wait_for()
  drag(.5,.5,.8,.5)
  click('적용')
  img=download()
  assert img.getpixel((400,75))[3]==0
  assert img.getpixel((240,250))==(255,0,0,255)
  assert img.getpixel((640,250))==(255,255,0,255)
  assert img.getpixel((400,400))==(0,255,0,255)
  click("되돌리기")
  assert download().getpixel((400,75))[3]==255
  click("다시 실행")
  assert download().getpixel((400,75))[3]==0
  q.locator(".desk-actions button").last.click()
  click("자동 복구 켜기")
  q.get_by_text("자동 복구 켜짐",exact=True).wait_for()
  q.reload()
  assert download().getpixel((640,250))==(255,255,0,255)
  edit()
  assert q.locator(".ly-row").count()==4
  click("원본 사진 숨기기")
  click("원본 사진 표시")
  click("취소")
  assert not errors,errors
  print(width,"layers, mask, lock, draw, image, export, history passed")
  q.close()
 big=sample(4000,3000,"#d69571")
 for worker in [False,True]:
  q=b.new_page(viewport=dict(width=1400,height=960))
  if not worker:q.add_init_script("window.OffscreenCanvas=undefined")
  q.goto(base+"#/tools/image")
  q.locator('.mp-drop input').set_input_files(big)
  q.locator('.mp-downloads a').wait_for()
  click("색 보정")
  q.locator(".mp-tone canvas").wait_for()
  q.get_by_label("채도",exact=True).fill("-100")
  q.evaluate("""()=>{window.slow=[];new PerformanceObserver(l=>slow.push(...l.getEntries().map(x=>x.duration))).observe({type:'longtask'})}""")
  click("적용")
  q.locator(".mp-downloads a").wait_for()
  q.wait_for_timeout(100)
  print("12MP worker",worker,"long tasks ms",q.evaluate("slow"))
  large=download()
  assert large.size==(4000,3000)
  assert len(set(large.getpixel((1,1))[:3]))==1
  q.close()
