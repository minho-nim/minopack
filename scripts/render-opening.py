"""Export the app's stationary layers after changes to paint.ts or the source scenery.
Run with BASE_URL pointing at a local production build, then rebuild for shipping.
"""
import base64
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1] / "public" / "opening"
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    for w,h in [(941,1672), (1672,941)]:
        for season,name in zip(["봄","여름","가을","겨울"], ["spring","seoul","autumn","winter"]):
            page = browser.new_page(viewport=dict(width=w,height=h), service_workers="block")
            page.route("**/api.open-meteo.com/**", lambda r:r.abort())
            page.add_init_script(f'localStorage.setItem("minopack:scenery:v1", JSON.stringify({{season:"{season}"}}))')
            page.goto(os.environ["BASE_URL"])
            page.wait_for_selector(".landscape[data-painted]")
            data = page.evaluate("""() => {
                const c=document.createElement('canvas');
                c.width=innerWidth;c.height=innerHeight;
                const ctx=c.getContext('2d');
                for(const layer of document.querySelectorAll('.plane > canvas:not(.park-snow)')){
                    ctx.drawImage(layer,0,Math.round(parseFloat(layer.style.top)*innerHeight/100));
                }
                return c.toDataURL('image/webp',.78).split(',')[1];
            }""")
            file = name + ("-phone" if w<h else "") + ".webp"
            (out/file).write_bytes(base64.b64decode(data))
            page.close()
    browser.close()
