# Vocab Builder — Middle School

Offline spaced-repetition flashcard PWA for a middle school student (grades 6–8,
ages ~11–14). Built by adapting the proven SAT app in `../sat-vocab`, live at
https://jackjames177.github.io/sat-vocab-builder/.

Decisions and phase status live in `PLAN.md`. This file holds the rules that
don't change from session to session.

This file is committed to a public repo. Keep the student's name, school, and
any personal details out of it and out of the code. That includes test names
and scores. `private/` is gitignored and holds parent-supplied material such as
the source word list with its teaching notes. Only the words themselves, their
roots, and rewritten definitions leave that folder.

The deck follows `src/data/headwords.json`, the parent-approved list of 400.
`content/headwords.md` is its review page.

## Starting point: reuse the engine, don't rewrite it

`../sat-vocab/src/srs/` is a pure, tested SM-2 engine — scheduler, queue (with
the reviews-first daily budget), session, streak, store, transfer — ~2,000
lines with 7 test files. It is audience-agnostic. Copy it as-is and keep its
tests passing. Any change to engine behaviour needs a reason and a test, and
anything that touches daily load needs a re-run of the load simulation.

`../sat-vocab` is read-only reference. Never edit it from this project. Its
`README.md` describes the architecture; its `PLAN.md` records why each piece
exists.

## Non-negotiables

- Offline-first PWA. No backend, accounts, analytics, ads, third-party
  scripts, CDNs, or remote fonts. Zero network calls at runtime. This is also
  what keeps a kids' app clear of data-collection concerns: nothing is
  collected.
- Progress lives only on the device.
- `schedule()` stays pure and source-agnostic; no study mode owns it.
- The session event log stays append-only.
- Practice mode never writes to the store.
- CI runs `npm test` before every deploy; a failing test blocks the deploy.

## Rename points — these MUST differ from the SAT app

Both apps deploy to the same origin (`jackjames177.github.io`). Browser
storage is shared per origin, not per path. If these stay the same, the two
apps silently overwrite each other's progress on any device or browser that
opens both — a shared family iPad, a parent testing on one phone, or any
Android install.

- `STORAGE_KEY` in `src/srs/store.ts` — currently `sat-vocab/v1`. Use
  `ms-vocab/v1`.
- `EXPORT_APP`, the envelope type, the filename, and the error message in
  `src/srs/transfer.ts` — so a sibling's export file is rejected instead of
  imported. Update `transfer.test.ts` to match.
- `package.json` name; manifest `name`/`short_name`/`description` in
  `vite.config.ts`; `<title>`, description, and `apple-mobile-web-app-title`
  in `index.html`; `README.md`.
- The app icon — different colour and letter, so the two apps are easy to tell
  apart on a shared home screen.
- The `introduction order` test in `src/data/words.test.ts` names SAT words
  (abate/abstain/abscond); rewrite it against this deck's own confusables.

## Audience rules for word content

The reader is 11–14. Every entry must pass all of these:

- **Words**: tiers 1–2 come from the parent's list (`private/source-list.csv`).
  Tier 3 is high-utility academic ("Tier 2") vocabulary that appears across
  school subjects. Write it as an original list; do not copy published
  vocabulary programs.
- **Tier** is priority: 1 Core and 2 Stretch (the parent's list), then 3
  School. Words are introduced in tier order, so the words with a deadline
  come first.
- **Definitions**: plain words, roughly 12 words or fewer. Never define a word
  with a harder word ("stubborn", not "intransigent"). Never use the word
  itself.
- **Examples**: two per word, in different settings, each roughly 140
  characters or fewer with one clear context clue that makes the meaning
  guessable. `example` goes on the card. `example2` is for fill-in-the-blank
  and must use exactly one form of the word. Settings a kid knows: school,
  classes, sports, fantasy football, anime, friends, family, pets, games,
  science, nature. No adult-world settings (jobs, contracts, audits,
  mortgages, politics) and no violence, romance, alcohol, betting, or brand
  names. Keep sports and anime generic: no real leagues, teams, shows, or
  characters.
- **Multiple meanings** are a middle school standard skill. Use the `senses`
  field for common second meanings a student will actually meet (draft,
  pitch, content, conduct). The primary meaning is the one to learn. A
  familiar meaning, like a sports "draft", goes in `senses` as the anchor,
  because a card whose front meaning he already knows gets a quick "Got it"
  and teaches nothing.
- **Roots**: words taught through a root carry `root` (key, meaning, parts).
  The card shows the parts and the family members he has already met. Family
  meanings must match across the deck.
- **Precision sets** (perilous / precarious / hazardous): `precisionSet`
  holds the set name and how this word differs from the others. The card lists
  the whole set.
- **Antonyms**: add where a clear one exists. Contrast is how kids anchor
  meaning.
- **`confusableWith`**: same rules as the SAT app: same part of speech, never
  synonyms of the word. Never a member of the word's own precision set.

## Defaults (adjustable in Settings)

- Cards per day: 20. New words per day: 5. Shorter sessions for attention span.
  Re-run the load simulation before changing either default.
- Introduction order: tier first, deterministic shuffle within the tier.
- Day rolls over at 4am local.

## Built late last time — build in from day one

1. Daily card budget, reviews first. Without it the review pile compounds and
   sessions become overwhelming by day 5–6.
2. Within-tier shuffle of new words, so look-alike words land on different
   days.
3. The `senses` field for multiple meanings.
4. The Keep studying panel: Continue / Learn more / Practice.
5. Example sentences written for the actual reader. The SAT examples are set
   in the adult world, which is fine at 17 and wrong at 12.

## Known gotchas

- iOS gives a home-screen-installed app separate storage from Safari. Install
  first, then study — progress made in a Safari tab won't follow.
- The dev service worker can serve a stale bundle. Before trusting a console
  error, check in a fresh tab or the production preview (`npm run preview`,
  port 4174).
- The GitHub Pages base path is derived from the repo name in the deploy
  workflow. Never hardcode it.
- If audio pronunciation is added, use only voices with
  `voice.localService === true`. Some Chrome voices are network-backed, which
  would break the zero-network rule.

## Content process

1. Write the deck in eight alphabetical batches of 50, following
   `src/data/headwords.json`: batches 01–04 are the parent's list, 05–08 the
   school words. The validator rejects any word, tier, part of speech, root
   family, or set that differs from the approved list.
2. Every batch must pass `src/data/words.test.ts`, including the kid-specific
   checks: definition word count, example length, a readability check, and a
   banned-topics word list. Readability is Flesch-Kincaid scored per card —
   definition then example, read as one passage, with the headword itself left
   out — and every card must be grade 8 or below while the whole deck averages
   grade 6 or below. Not per line: FK is a passage measure, and a grade-7 cap
   on each line alone failed a third of plainly simple definitions ("important
   enough to make a difference" scores 8.4). Don't contort a clearly simple
   entry to pass; flag it.
3. Run the semantic overlap audit — distractors whose definitions are too close
   to the word's own.
4. Export the full list as a text file for human review. Expect an outside
   audit; judge each suggestion on its merits and accept or decline it with a
   reason.
5. Before calling content done, have the student try about 10 cards and note
   where they hesitate.

## How to work with me

- Plan before building. Ask when a decision is mine; otherwise recommend a
  default rather than listing options.
- Verify, don't assume: tests, the browser at 375×812 in light and dark, and a
  simulation for anything that changes daily load. Report results with
  evidence.
- Explain infrastructure in plain language.
- Commits use the repo-local noreply identity (JackJames177,
  `268801699+JackJames177@users.noreply.github.com`), never my real email. Ask
  before creating a GitHub repo or anything else public.
