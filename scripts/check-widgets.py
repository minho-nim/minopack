"""Check dashboard personalization on a local production build."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

def capture(name):
    if "CAPTURES" in os.environ:
        page.wait_for_timeout(380)
        page.screenshot(path=Path(os.environ["CAPTURES"])/f"{name}-{width}.jpg",quality=93)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM","/usr/bin/chromium"))
    for width in [400,1400,320,768]:
        page=browser.new_page(viewport=dict(width=width,height=844),has_touch=width<500,
            reduced_motion="reduce" if width==320 else "no-preference",service_workers="block")
        page.set_default_timeout(5500)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.clock.set_fixed_time("2026-06-15T10:37:00Z")
        page.route("**/api.open-meteo.com/**",lambda r:r.fulfill(json={"current":{"time":"2026-06-15T19:30","weather_code":0,"temperature_2m":24}}))
        page.goto(os.environ["BASE_URL"],wait_until="networkidle")
        board=page.locator("#board")
        def button(label):
            return board.get_by_role("button",name=label,exact=True)
        def fit():
            assert board.evaluate("el=>el.scrollWidth<=el.clientWidth"),width
        page.locator(".board-grip").click()
        page.wait_for_timeout(520)
        assert board.locator("article").count()==9
        capture("before")
        button("대시보드 설정").click()
        picker=board.locator("select")
        button("작게").click()
        button("이름").click()
        picker.select_option("도구")
        button("크게").click()
        button("설명").click()
        board.get_by_text("그룹 순서",exact=True).click()
        button("도구 위로").click()
        board.get_by_text("그룹 순서",exact=True).click()
        board.evaluate("d=>{d.scrollTop=0;d.querySelector('.board-content').scrollTop=0}")
        fit()
        assert board.locator(".board-content").evaluate("d=>d.scrollWidth<=d.clientWidth && d.getBoundingClientRect().bottom<=document.querySelector('#board .board-grip').getBoundingClientRect().top")
        capture("options")
        button("완료").click()
        board.evaluate("d=>{d.scrollTop=0;d.querySelector('.board-content').scrollTop=0}")
        fit()
        capture("after")
        if width>=1000:
            assert board.locator(".single-group").first.locator("article").nth(1).bounding_box()["x"]>width/2
        board.get_by_role("button",name="대시보드 설정").click()
        board.get_by_text("즐겨찾기 순서",exact=True).click()
        if width==1400:
            rows=board.locator(".board-options li")
            rows.first.drag_to(rows.nth(1))
        else:
            button("Valumin 아래로").click()
        button("완료").click()
        assert board.locator(".favorites strong").first.inner_text()=="NutriFit"
        page.reload(wait_until="networkidle")
        page.locator(".board-grip").click()
        page.wait_for_timeout(420)
        assert board.locator("section").first.get_attribute("data-size")=="크게"
        assert board.locator("section").first.locator(".long-purpose").first.is_visible()
        assert not board.locator(".favorites .app-copy>span").first.is_visible()
        button("대시보드 설정").click()
        for name in ["도구","즐겨찾기","게임"]:
            picker.select_option(name)
            button(name+" 표시").click()
        page.keyboard.press("Escape")
        assert board.locator("article").count()==0
        board.locator("input[type=search]").fill("MinFolder")
        assert board.locator("article").count()==1
        page.keyboard.press("Escape")
        button("그룹 설정").click()
        picker.select_option("도구")
        button("도구 기본값 복원").click()
        button("완료").click()
        assert board.locator("article").count()==2
        fit()
        assert not errors,errors
        print(width,"대시보드 설정, 저장, 검색, 빈 상태, 초기화 통과",flush=True)
        page.close()
    browser.close()
