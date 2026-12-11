# 하늘선 (Skyline)

A school tool that puts the day's air-quality readings on top of the class timetable and answers
one question: **which outdoor periods should move, and when should we open the windows?**

Built for the **Clean Air** track of unihacks (2026).

Live: https://hadangs516.github.io/skyline/

## The problem

Korean schools get a four-step air-quality grade (좋음 / 보통 / 나쁨 / 매우나쁨) every day, but the
grade arrives as a number on a homepage while the timetable is a piece of paper on the wall. A PE
teacher at 2 p.m., a lunch break at noon and a homeroom at 9 a.m. all read the same "나쁨" and make
three different guesses. Meanwhile the useful move — shifting one period by an hour, or opening the
windows at the cleanest hour — costs nothing and is rarely made.

## What it does

- Scores every hour of the school day (0–100) for outdoor activity, from PM-10, PM-2.5 and ozone
  grades, weighted by how much air each activity actually takes in.
- Goes period by period: indoor periods stay put, outdoor and PE periods get "keep / move to a
  better hour (±2h) / switch to an indoor activity".
- Picks the two best hours for ventilation.
- Writes the homeroom announcement in plain Korean, ready to copy into a class chat.
- Prints as a one-page card for the staff room.

## Data

The demo starts from **illustrative values** for a December day in Pohang, clearly labelled as such.
Real use: copy the hourly readings from AirKorea into the 자료 tab in the form
`hour,PM-10,PM-2.5,O₃` and the plan recomputes. Nothing leaves the browser — no server, no account,
no storage.

## Scoring

| Item | Values |
| --- | --- |
| Weights | PM-2.5 0.45 · PM-10 0.35 · O₃ 0.20 |
| Activity intensity | indoor 0.25 · window 0.55 · outdoor 1.0 · hard exercise 1.45 |
| Grade breakpoints (㎍/㎥, O₃ ppm) | PM-10 30/80/150 · PM-2.5 15/35/75 · O₃ 0.030/0.090/0.150 |

Exposure = Σ weight × (grade−1)/3 × intensity, and the suitability score is `100 − 100 × exposure`.
A move is recommended only when it beats the current hour by enough to change the band; ties keep the
original hour, and distance costs 0.5 points so the tool does not send a class across the day for
nothing.

## Run

    python3 -m http.server 8080     # then open http://localhost:8080

No build step and no dependencies: `engine.js` is the model, `index.html` the whole UI.

## Tests

    node tests/engine.test.js                                   # 10 model tests
    LD_LIBRARY_PATH=/workspace/tools/chromedeps/lib/x86_64-linux-gnu:/workspace/tools/chromedeps/usr/lib/x86_64-linux-gnu:/workspace/tools/browserlibs/usr/lib/x86_64-linux-gnu \
      python3 tests/test_app.py                                  # 29 checks against the real page

The model tests cover the grade boundaries, monotonicity in activity intensity and pollutant weights,
the ±2-hour window and tie-breaking, CSV parsing (headers, bad rows, spaces) and the bad-air branch.
The page tests drive Chromium: chart bars per hour, editing a period, importing a day of readings,
restoring the sample, the about tab, a 360 px layout and a clean console.

## Credits

Design, model and code: 한지유 (Jiyu Han), 2026. AI assistants (Claude, GPT) were used for
ideation, review and copy editing; the scoring model, the tie-breaking rule and the interface were
checked line by line and covered by the tests above.

Grade breakpoints follow the Ministry of Environment / AirKorea four-step scale. This is a planning
aid for teachers, not a medical judgement.
