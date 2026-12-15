import os
from playwright.sync_api import sync_playwright

base=os.environ["BASE_URL"].rstrip("/")+"/"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    for width in [400,1400]:
        q=b.new_page(viewport={"width":width,"height":844},timezone_id="America/New_York")
        q.set_default_timeout(4000)
        q.clock.set_fixed_time("2026-06-15T01:24:00Z")
        errors=[]
        q.on("pageerror",lambda e:errors.append(str(e)))
        def forecast(r):
            if code is None:
                return r.abort()
            r.fulfill(json={"current":{"time":time,"weather_code":code,"temperature_2m":7,
                "cloud_cover":0 if code==0 else 96,"wind_speed_10m":18,"precipitation":1 if code>=51 else 0}})
        q.route("https://api.open-meteo.com/**",forecast)
        for code,kind in [(0,"맑음"),(3,"흐림"),(45,"안개"),(65,"비"),(75,"눈"),(95,"뇌우"),(None,"")]:
            time="2026-06-15T10:15"
            if code==95:
                time="2026-06-15T22:15"
                q.clock.set_fixed_time("2026-06-15T13:24:00Z")
            q.goto(base,wait_until="networkidle")
            assert q.locator(".scene").get_attribute("data-weather")==kind
            assert q.locator(".drops").count()==int(kind in ["비","눈","뇌우"])
            if kind:
                forecast_button=q.locator('.home-clock [title="서울 시간별 예보"]')
                assert "7°" in forecast_button.inner_text()
                forecast_button.click()
                assert q.get_by_role("link",name="날씨 제공 · Open-Meteo").is_visible()
                q.keyboard.press("Escape")
            if code in [65,75]:
                q.keyboard.press("Escape")
                q.locator(".studio-enter").click()
                q.wait_for_timeout(900)
                assert q.locator(".studio-back").is_visible()
            q.screenshot(path=f"/tmp/weather-{width}-{code}.png")
            if code==75:
                q.emulate_media(reduced_motion="reduce")
                assert q.locator(".drops i").first.evaluate("e=>getComputedStyle(e).animationName")=="none"
                q.emulate_media(reduced_motion="no-preference")
            if code in [65,75]:
                q.locator(".studio-back").click()
                q.wait_for_timeout(900)
        assert not errors,errors
        q.close()
        print(width,"서울 날씨, 동작 줄이기, 연결 실패 통과")
    b.close()
