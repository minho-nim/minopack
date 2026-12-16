"""Run against the built site with BASE_URL set. External launches are stubbed."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

def check(browser, width):
    page = browser.new_page(viewport={"width":width,"height":568 if width==320 else 844})
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.context.route("https://minho-nim.github.io/**",lambda r:r.fulfill(body="OK"))
    page.route("**/api.open-meteo.com/**",lambda r:r.abort())
    page.clock.set_fixed_time("2026-06-15T11:30:00+09:00")
    page.goto(os.environ["BASE_URL"],wait_until="networkidle")
    def shot(name):
        if path:=os.getenv("CAPTURE_DIR"):
            page.screenshot(path=Path(path)/f"{width}-{name}.jpg",quality=93)
    def launch(action, suffix):
        with page.expect_popup() as popup:
            action()
        popup.value.wait_for_url("https://minho-nim.github.io/"+suffix)
        popup.value.close()
        page.bring_to_front()
    dialog=page.locator("#launcher")
    field=dialog.locator("input")
    search=page.locator(".mobile-search")
    shot("start")
    search.click()
    assert dialog.locator("a").count()==16
    field.fill("no matches")
    assert dialog.get_by_text("다시 검색").is_visible()
    field.fill("ㅁㅅㅁ")
    assert dialog.locator("a").count()==1
    launch(lambda:field.press("Enter"),"musclemap/")
    dialog.get_by_role("button",name="검색어 지우기").click()
    shot("recent")
    launch(dialog.get_by_role("link",name="NutriFit").click,"NutriFit-web/")
    page.keyboard.press("Escape")
    assert not dialog.is_visible()
    assert page.locator(".resume-app").inner_text().endswith("NutriFit")
    page.keyboard.press("Control+k")
    field.fill("샘플")
    field.press("ArrowDown")
    launch(lambda:page.keyboard.press("Enter"),"Valumin/?mode=demo")
    page.reload(wait_until="networkidle")
    shot("home")
    launch(page.locator(".resume-app").click,"Valumin/?mode=demo")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    search.click()
    dialog.get_by_text("기록 지우기").click()
    assert not page.locator(".resume-app").count()
    assert not dialog.is_visible()
    page.goto(os.environ["BASE_URL"]+"#/app/musclemap")
    launch(page.locator(".related a").click,"NutriFit-web/")
    page.goto(os.environ["BASE_URL"]+"#/app/unknown")
    page.get_by_text("앱을 찾지 못했어요").wait_for()
    assert not errors, errors
    page.context.close()
    print(width,"OK")

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for width in [400,1400,320]:
        check(browser,width)
    browser.close()
