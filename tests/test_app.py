"""하늘선 tests. Runs the engine and the real page in Chromium via Playwright.

    python3 tests/test_app.py
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / "index.html").as_uri()
results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " — " + str(detail)))


ENGINE_TESTS = r"""
() => {
  const E = window.SkyEngine, out = {};
  out.grade = [
    E.gradeOf('pm10',30), E.gradeOf('pm10',31), E.gradeOf('pm10',81), E.gradeOf('pm10',151),
    E.gradeOf('pm25',15), E.gradeOf('pm25',76), E.gradeOf('o3',0.030), E.gradeOf('o3',0.151)
  ];
  out.badValue = E.gradeOf('pm25', -1);
  out.clean = E.suitability({pm10:1,pm25:1,o3:1},'outdoor');
  out.dirty = E.suitability({pm10:4,pm25:4,o3:4},'outdoor');
  const air = {pm10:3,pm25:3,o3:2};
  out.intensity = ['indoor','window','outdoor','hard'].map(a => E.suitability(air,a));
  out.weights = [E.hourlyExposure({pm10:4,pm25:1,o3:1},'outdoor'), E.hourlyExposure({pm10:1,pm25:4,o3:1},'outdoor')];
  const flat = []; for (let h=7; h<=18; h++) flat.push({hour:h,pm10:2,pm25:2,o3:2});
  out.tie = E.bestHourFor(flat,12,2).hour;
  const clean11 = flat.map(h => h.hour===11 ? {hour:11,pm10:1,pm25:1,o3:1} : h);
  out.moved = E.bestHourFor(clean11,12,2).hour;
  const clean15 = flat.map(h => h.hour===15 ? {hour:15,pm10:1,pm25:1,o3:1} : h);
  out.outsideWindow = E.bestHourFor(clean15,12,2).hour;
  const rows = E.parseCsv('시각,PM10,PM25,O3\n\n9,44,22,0.019\nbad,line\n10, 38 , 18 , 0.029 \n');
  out.csv = [rows.length, rows[0].hour, rows[1].pm25, rows[1].pm10];
  const sample = E.parseCsv(E.SAMPLE.hours.map(h=>[h.hour,h.pm10v,h.pm25v,h.o3v].join(',')).join('\n'));
  const plan = E.buildPlan(sample, E.DEFAULT_TIMETABLE, {window:2});
  out.indoorStay = plan.slots.filter(s=>s.slot.activity==='indoor').every(s=>s.action==='keep');
  out.vent = plan.ventilation.map(v=>v.hour);
  out.avg = plan.averageScore;
  const bad = []; for (let h=7; h<=18; h++) bad.push({hour:h,pm10:4,pm25:4,o3:4});
  const p2 = E.buildPlan(bad, [{id:'p',label:'체육',hour:10,activity:'hard'}], {});
  out.badAction = p2.slots[0].action;
  out.badHeadline = p2.headline;
  out.notif = E.notificationText(plan, '12월 12일');
  try { E.gradeOf('co2', 5); out.unknownOk = false; } catch(e) { out.unknownOk = true; }
  try { E.suitability({pm10:1,pm25:1,o3:1}, 'flying'); out.unknownAct = false; } catch(e) { out.unknownAct = true; }
  return out;
}
"""


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(URL)
        page.wait_for_timeout(300)

        r = page.evaluate(ENGINE_TESTS)
        check("grade boundaries (AirKorea 4-step)", r["grade"] == [1, 2, 3, 4, 1, 4, 1, 4], r["grade"])
        check("negative concentration is not graded", r["badValue"] is None, r["badValue"])
        check("clean air scores 100", r["clean"] == 100, r["clean"])
        check("worst air scores 0", r["dirty"] == 0, r["dirty"])
        check("harder activity never scores higher", r["intensity"] == sorted(r["intensity"], reverse=True), r["intensity"])
        check("PM-2.5 outweighs PM-10", r["weights"][1] > r["weights"][0], r["weights"])
        check("tie keeps the requested hour", r["tie"] == 12, r["tie"])
        check("moves to the cleaner hour inside the window", r["moved"] == 11, r["moved"])
        check("stays put when the only cleaner hour is outside the window", r["outsideWindow"] == 12, r["outsideWindow"])
        check("CSV parsing skips header/bad rows", r["csv"] == [2, 9, 2, 2], r["csv"])
        check("indoor slots never move", r["indoorStay"], r["indoorStay"])
        check("two ventilation hours, in order", len(r["vent"]) == 2 and r["vent"][0] < r["vent"][1], r["vent"])
        check("day average in range", 0 < r["avg"] <= 100, r["avg"])
        check("bad air turns PE into indoor", r["badAction"] == "indoor", r["badAction"])
        check("bad-air guidance text", "야외 활동을 하지 말고" in r["badHeadline"], r["badHeadline"])
        check("notification starts with the date", r["notif"].startswith("[12월 12일 야외활동 안내]"), r["notif"][:40])
        check("unknown pollutant rejected", r["unknownOk"])
        check("unknown activity rejected", r["unknownAct"])

        # --- page-level behaviour ---
        check("chart draws one bar per hour", page.locator("#chart .bar").count() == 14, page.locator("#chart .bar").count())
        check("timetable rows rendered", page.locator("#slots li").count() == 8, page.locator("#slots li").count())
        check("verdict rendered", len(page.locator("#verdict").inner_text()) > 5)
        before = page.locator("#slots").inner_text()

        page.click("text=시간표 고치기")
        check("editor tab opens", page.locator("#panel-editor").is_visible())
        # Move PE (14:00) to 20:00, an hour with worse air, and expect the plan to change.
        page.select_option('select[data-i="4"][data-f="hour"]', "20")
        page.wait_for_timeout(200)
        after = page.locator("#slots").inner_text()
        check("editing the timetable recomputes the slot list", after != before and "20시" in after, after[:80])

        page.click("text=자료 넣기")
        page.fill("#csvInput", "9,20,10,0.01\n10,25,12,0.02\n11,30,14,0.02\n")
        page.click("#applyCsv")
        page.wait_for_timeout(200)
        check("CSV import is confirmed", "3개 시각" in page.locator("#csvMsg").inner_text(), page.locator("#csvMsg").inner_text())
        check("chart resized to imported hours", page.locator("#chart .bar").count() == 3, page.locator("#chart .bar").count())

        page.click("text=예시 데이터")
        page.click("#loadSample")
        page.wait_for_timeout(200)
        check("sample restore brings 14 hours back", page.locator("#chart .bar").count() == 14, page.locator("#chart .bar").count())

        page.click("text=근거와 기준")
        check("about tab explains weights", "0.45" in page.locator("#panel-about").inner_text())

        page.set_viewport_size({"width": 360, "height": 780})
        page.wait_for_timeout(150)
        check("no horizontal overflow at 360px", page.evaluate("document.documentElement.scrollWidth <= 361"),
              page.evaluate("document.documentElement.scrollWidth"))

        check("no console errors", not errors, errors[:3])
        browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
