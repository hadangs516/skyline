## Inspiration

Children breathe faster than adults and take in more air for their size, so the same polluted hour costs a child more. My school in Pohang gets an air-quality grade every morning, but it arrives as a number on a website while the timetable is a sheet of paper on the wall. Nobody puts the two together, so PE can run at the dirtiest hour of the day while the cleanest hour passes unused. Skyline puts the two together and answers one question: which outdoor periods should move today, and when should we open the windows?

## What it does

- Scores every school hour from 0 to 100 for each kind of activity, using PM-10, PM-2.5 and ozone readings, so a PE class is judged at PE intensity, not walking intensity.
- For each outdoor or PE period it says keep, swap with another period up to two hours away, or switch to an indoor activity, and it shows the score before and after.
- It only moves a period when the gain is at least 8 points or crosses a band, and only inside school hours.
- It picks two ventilation hours inside the school day, at least two hours apart.
- It writes the class announcement in Korean or English and prints a one-page card for the staff room. Judges can open the English version directly: hadangs516.github.io/skyline/?lang=en

## How it works

Each reading becomes a health weight between 0 and 1, anchored on the official Korean breakpoints and interpolated in between. The weight rises slowly through "moderate" and steeply through "unhealthy". The three pollutants are weighted (PM-2.5 0.45, PM-10 0.35, ozone 0.20) and multiplied by activity intensity (indoor 0.25, by a window 0.55, outdoors 1.0, hard exercise 1.45). The intensity factors and the top end of the "very unhealthy" range are my own design choices, and the app says so on its "How it works" tab.

Everything runs in the browser with plain HTML and JavaScript: no server, no account, no data leaving the device.

## Challenges

My first model scored grades, not concentrations, so a whole day collapsed into two numbers and the chart said nothing. Interpolating between the official breakpoints fixed that. I also found that PE was being scored as if students were walking, which made a 52-point hour look fine. A test now checks that every period is scored at its own intensity. I do not have a live AirKorea API key, so the demo uses a clearly labelled sample day and real use is one paste from AirKorea.

## What I learned

A score a teacher cannot argue with is worse than no score. The useful version shows the rule, the numbers and the hour it moved, and the teacher makes the final call.

## What's next

- Flags for students with asthma or allergies, which lower the threshold for that class.
- A live AirKorea feed and a weekly view.
- Asking teachers at my school whether a two-hour window matches how timetables really move.

## Built with AI

AI assistants (Claude, GPT) were used for ideation, code review and English copy editing. I checked the scoring model, the move rules and every screen myself, and 14 model tests plus browser checks cover them. Grade breakpoints come from the Korean Ministry of Environment and AirKorea four-step scale. The point that children take in more air for their size comes from the WHO report "Air pollution and child health: prescribing clean air" (2018).
