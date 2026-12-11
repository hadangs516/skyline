"""Screenshots for the Devpost gallery. python3 tests/shots.py"""
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "screenshots"
OUT.mkdir(exist_ok=True)
URL = (ROOT / "index.html").as_uri()

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1360, "height": 1000}, device_scale_factor=2)
    page.goto(URL)
    page.wait_for_timeout(400)
    page.screenshot(path=str(OUT / "01-plan.png"), full_page=True)

    # A day with bad air, to show the tool actually changing the timetable.
    page.click("text=자료 넣기")
    page.fill("#csvInput", "\n".join([
        "8,45,22,0.012", "9,52,28,0.018", "10,66,38,0.024", "11,78,45,0.030",
        "12,84,52,0.036", "13,90,58,0.042", "14,95,61,0.050", "15,88,55,0.044",
        "16,74,43,0.031", "17,63,35,0.022", "18,58,31,0.015",
    ]))
    page.click("#applyCsv")
    page.wait_for_timeout(300)
    page.click("text=오늘의 계획")
    page.wait_for_timeout(300)
    page.screenshot(path=str(OUT / "02-bad-air-day.png"), full_page=True)

    page.click("text=시간표 고치기")
    page.wait_for_timeout(200)
    page.screenshot(path=str(OUT / "03-editor.png"), full_page=True)

    page.click("text=오늘의 계획")
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_timeout(250)
    page.screenshot(path=str(OUT / "04-mobile.png"), full_page=True)
    b.close()
print("saved", sorted(p.name for p in OUT.glob("*.png")))
