## Inspiration

My school in Pohang gets an air-quality grade every morning: 좋음, 보통, 나쁨, 매우나쁨. It arrives as a number on a homepage. The timetable is a piece of paper on the wall. Nobody connects the two.

So on a 나쁨 day, three things happen at once: the PE teacher guesses and holds class anyway, the lunch break moves outside because that is when lunch is, and every classroom keeps its windows shut from 8 a.m. to 4 p.m. — including the two hours when the air outside was actually cleaner than the air inside. All three decisions cost nothing to make better. They just need the two pieces of paper put on top of each other.

**하늘선 (Skyline)** does that one thing: it lays the day's readings over the timetable and answers "which period should move, and when do we open the windows?"

## What it does

- Scores every hour of the school day from 0 to 100 for outdoor activity, using PM-10, PM-2.5 and ozone grades, weighted by how much air each kind of activity actually takes in (a homeroom breathes 0.25 of an outdoor PE class).
- Goes period by period. Indoor periods stay put. Outdoor and PE periods get one of three verdicts: **keep**, **move to a better hour (±2h)**, or **switch to an indoor activity** — with the score difference shown, so a teacher can disagree with a number instead of a black box.
- Picks the two best hours for ventilation instead of "open the windows sometime".
- Writes the homeroom announcement in plain Korean, ready to paste into the class chat, and prints as a one-page card for the staff room.

## Track

**Clean Air** — the tool exists to make air-quality information usable at the moment a school decides something, which is what the track asks for ("make air-quality information easier to understand or help schools plan outdoor activities around pollution").

## How I built it

Plain HTML, CSS and JavaScript with no build step and no dependencies. `engine.js` holds the model — grade conversion, weighted exposure, the ±2h search, ventilation choice, CSV parsing — and `index.html` is the whole interface. Everything runs in the browser: no server, no account, no storage, no data leaving the device.

The demo starts on clearly-labelled illustrative values for a December day in Pohang, so a judge can open the link and see the whole flow without any data. Real use is one paste: `hour,PM-10,PM-2.5,O₃` copied from AirKorea.

## Challenges

**Ties are the hard part, not the arithmetic.** My first version sent a class three hours later for a one-point gain, which no teacher would ever do. Distance now costs 0.5 points per hour, so a shift has to earn itself, and equal scores keep the original hour — the tool stays quiet unless moving is actually worth it.

**Being honest about the data.** The readings are the weak point: I do not have an API key for live AirKorea data, so rather than fake a live feed I made the sample data obviously a sample and put the paste box front and centre. A teacher can see exactly which numbers produced which verdict.

**Explaining a grade.** "나쁨" hides three different problems. The tool names which pollutant is driving the day and gives guidance for that one (PM-2.5 advice is not ozone advice: ozone peaks in the afternoon, dust does not).

## What I learned

A score nobody can argue with is worse than no score. The useful version shows the rule, the weight and the hour it moved — and then lets a teacher override it.

## What's next

- A live AirKorea fetch (needs an API key) and a weekly view.
- Per-student sensitivity flags (asthma, allergies), which change the threshold, not the score.
- A Korean-language teacher survey to check whether the ±2h window matches how timetables actually move.

## Built with AI

AI assistants (Claude, GPT) were used for ideation, code review and English copy editing. The scoring model, the tie-breaking rule and every interface state were checked line by line and covered by 10 model tests and 29 browser checks (grade boundaries, monotonicity, window and tie behaviour, CSV edge cases, bad-air branch, 360 px layout, clean console). Sources for the grade breakpoints are the Ministry of Environment / AirKorea four-step scale.
