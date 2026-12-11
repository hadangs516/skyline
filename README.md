# 하늘선 (Skyline)

A school tool that puts the day's air-quality readings on top of the class timetable and answers
one question: **which outdoor periods should move, and when should we open the windows?**

Built for the **Clean Air** track of unihacks (2026).

Live: https://hadangs516.github.io/skyline/ · English: https://hadangs516.github.io/skyline/?lang=en

## The problem

Korean schools get a four-step air-quality grade (좋음 / 보통 / 나쁨 / 매우나쁨) every day, but the
grade arrives as a number on a homepage while the timetable is a piece of paper on the wall. A PE
teacher at 2 p.m., a lunch break at noon and a homeroom at 9 a.m. all read the same "나쁨" and make
three different guesses. Meanwhile the useful move — shifting one period by an hour, or opening the
windows at the cleanest hour — costs nothing and is rarely made.

## What it does

- Scores every hour of the school day (0–100) for each kind of activity — a PE class at PE
  intensity, not walking intensity — from PM-10, PM-2.5 and ozone readings.
- Goes period by period: indoor periods stay put, outdoor and PE periods get "keep / swap with a
  period up to two hours away / switch to an indoor activity", with the score before and after.
- Picks two ventilation hours inside the school day, at least two hours apart.
- Writes the homeroom announcement in Korean or English, ready to copy into a class chat.
- Prints as a one-page card for the staff room.

## Data

The demo starts from **illustrative values** for a December day in Pohang, clearly labelled as such.
Real use: copy the hourly readings from AirKorea into the 자료 tab as `hour,PM-10,PM-2.5,O₃` — lines
may also read `9` or `09:00` or `2026-12-11 09:00` — and the plan recomputes. Nothing leaves the
browser: no server, no account, no storage.

## English

The interface is Korean by default for the teachers it was built for. The **English** button in the
header, or `?lang=en` in the address, switches the whole page — labels, plan text, announcement and
help tab — to English.

## Scoring

| Item | Values |
| --- | --- |
| Weights | PM-2.5 0.45 · PM-10 0.35 · O₃ 0.20 |
| Activity intensity | indoor 0.25 · window 0.55 · outdoor 1.0 · hard exercise 1.45 |
| Grade breakpoints (㎍/㎥, O₃ ppm) | PM-10 30/80/150 · PM-2.5 15/35/75 · O₃ 0.030/0.090/0.150 |
| Curve anchors (weight) | 0 · 0.05 · 0.2 · 0.6 · 1 at the breakpoints, interpolated in between |

Each reading becomes a health weight from 0 to 1. The anchors sit on the official Korean breakpoints
and the weight is interpolated between them, so it rises slowly through 보통 and steeply through 나쁨
and 16 ㎍/㎥ and 35 ㎍/㎥ no longer score the same. The last anchor (twice the 나쁨 limit) and the
activity intensities are my own design choices, and the **How it works** tab says so.

A period moves only inside the school day, only within ±2 hours, and only when the move earns at least
8 points or changes the band; distance costs 0.5 points so a class is never sent across the day for
nothing. Ventilation hours are chosen inside the school day, at least two hours apart. A PE period is
scored at PE intensity (1.45), not walking intensity.

## Run

    python3 -m http.server 8080     # then open http://localhost:8080

No build step and no dependencies: `engine.js` is the model, `index.html` the whole UI.

## Tests

    node tests/engine.test.js     # 14 model tests
    python3 tests/test_app.py     # page checks against the real page in Chromium

The model tests cover the grade boundaries, monotonicity in activity intensity and pollutant weights,
the ±2-hour window and tie-breaking, the move rule (inside the school day, no double-booked hour, a
one-point gain is not worth a move), CSV parsing (`9`, `09:00` and dated hours, headers, bad rows),
PE scored at PE intensity, the bad-air branch and the announcement text. The page tests drive
Chromium: chart bars per hour, editing a period, importing a day of readings, restoring the sample,
the about tab, a 360 px layout and a clean console.

## Credits

Design, model and code: 한지유 (Jiyu Han), 2026. AI assistants (Claude, GPT) were used for
ideation, review and copy editing; the scoring model, the tie-breaking rule and the interface were
checked line by line and covered by the tests above.

Grade breakpoints follow the Ministry of Environment / AirKorea four-step scale. This is a planning
aid for teachers, not a medical judgement.
