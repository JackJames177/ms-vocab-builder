# Word Builder

A spaced-repetition vocabulary app for middle school (grades 6–8). Installable
to an iPad or phone home screen, works fully offline, stores everything
on-device.

Live at https://jackjames177.github.io/ms-vocab-builder/.

Adapted from the [SAT Vocab Builder](https://github.com/JackJames177/sat-vocab-builder):
same tested scheduling engine, with the content, defaults, and card made for
an 11–14-year-old.

## What it does

- **400 words in three priority tiers**: a parent-supplied core and stretch
  list of 200, then 200 cross-subject school words. Each has a plain
  definition, two example sentences set in different places, similar and
  opposite words, and a second meaning where a common one exists.
- **Root families and precision sets** on the back of the card: a word's
  parts, with the family members already learned ("re (back) + spect (look)"),
  and for near neighbours (perilous / precarious / hazardous) how each one
  differs.
- **Spaced repetition** (simplified SM-2) with three buttons — **Missed it /
  Got it / Easy** — deciding when each word comes back, from one day to six
  months.
- **Fill in the blank.** Once he has recalled a word twice, its reviews ask
  him to type it into a sentence, with the definition as a clue, and the app
  grades the answer. A word from the card's Similar list gets another try. A
  look-alike deck word (*omit* for *emit*) is marked wrong, and the card says
  what the typed word means. A small spelling slip still counts. Settings can
  switch reviews back to flashcards only.
- **A daily card budget** (20 by default). Reviews come first, and new words
  fill the room left. A busy day runs about 8 or 9 minutes with fill-in, or
  about 5 with flashcards only.
- **Tap-to-hear pronunciation** using the device's own offline voices.
- **Keep studying** — once the day's cards are done, learn a few more words or
  practice without touching the schedule.
- **Streaks, stats, and a 7-day review forecast.**
- **Export / import** progress as a file to move devices.

## Running locally

```bash
npm install
npm run dev          # http://localhost:5175
```

| Command | What it does |
|---|---|
| `npm test` | Vitest suite: scheduling engine, word-data validator, load simulation |
| `npm run sim` | Print the daily-load simulation report |
| `npm run audit` | Rank confusable pairs whose definitions overlap |
| `npm run export -- 01` | Write one batch as a review page (`content/batch-01.md`); `-- all` writes the whole deck for an outside reviewer |
| `npm run build` | Typecheck + production build into `dist/` |
| `npm run preview` | Serve the production build on :4175 (needed to test offline) |
| `npm run icons` | Regenerate the app icon set from inline SVG |

Ports differ from the SAT app (5174 / 4174) so both can run at once.

## Deploying

Pushing to `main` triggers `.github/workflows/deploy.yml`, which runs the
tests, builds, and publishes to GitHub Pages. A failing test blocks the
deploy. The build derives its base path from the repo name — Project Pages
serve from `/<repo>/`, and the service worker scope must match or offline
support breaks.

One-time setup: in the repo's **Settings → Pages**, set **Source** to
**GitHub Actions**.

## Installing on an iPad

Open the deployed URL in Safari, then **Share → Add to Home Screen**, and
study from the home-screen icon. Install *before* studying: iOS keeps a
home-screen app's storage separate from Safari's, so progress made in a Safari
tab won't carry over. Installing also protects against iOS clearing a
plain website's storage after about 7 days of non-use. Export progress now and then
as a backstop.

## Living next to the SAT app

Both apps are served from `jackjames177.github.io`, and browser storage is
shared per site, not per path. They are kept apart by:

- a different storage key (`ms-vocab/v1` vs `sat-vocab/v1`);
- a different export tag, so the SAT app's export file is rejected here;
- a different name, icon (coral W vs indigo V), and colour.

Tests check the first two.

## Architecture

```
src/
  srs/          The SAT app's engine, unchanged apart from defaults and the
                storage key — pure, fully tested, no React, no DOM
    scheduler   SM-2 intervals and ease; schedule() takes `today` as an argument
    queue       Which words a session contains, with the reviews-first budget
    session     In-session state: order, missed-word re-showing, progress
    store       localStorage persistence, session log, derived stats
    transfer    Export/import serialization and validation
  data/         The deck as JSON batches, plus the validator (words.test.ts),
                readability scoring, the banned-topics list, and fill-in
                grading (blank.ts finds the blank, fill.ts checks the answer)
  lib/          Grade mappings for both card types; which card type a review
                uses (cardMode.ts); on-device voice selection
  sim/          Daily-load simulation, run as part of the test suite
  components/   Screens: session card, browse, stats, settings
  hooks/        useStore (progress), useSpeech (pronunciation)
```

Decisions worth knowing if you extend it:

- **`schedule()` is pure and source-agnostic.** Both card types map their
  outcomes to the engine's grades in `lib/grades.ts`, so the engine doesn't
  know which card was shown:
  - the flashcard's three buttons send `again` / `good` / `easy`;
  - a right typed answer sends `easy`, or `good` with a spelling slip;
  - after a wrong one, he chooses `again` ("Missed it") or `hard` ("I knew
    what it meant").

  `hard` is sent only from that second choice.
- **The session event log is append-only and cannot be reconstructed.**
  Streaks and history depend on it.
- **The load simulation guards the defaults.** It runs the real engine and
  the real card-type rule for a simulated year. Each schedule is checked:
  every day, weekdays only, weekdays with a student who always taps "Missed
  it" after a wrong fill-in, and flashcards only. The tests fail if a busy day
  exceeds 30 cards or 10 minutes, if a backlog lasts over 10 study days, or
  if introducing the words takes too long: 150 days for the parent's 200, or
  365 for all 400.
- **Pronunciation never uses a network voice.** Only voices reporting
  `localService === true` are used; Apple's novelty voices are excluded too.

## Data and privacy

No backend, no accounts, no analytics, no network calls at runtime — nothing
is collected. Progress lives in `localStorage` on the device. Sharing the URL
gives someone their own independent copy.
