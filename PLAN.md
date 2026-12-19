# Middle School Vocab Builder — Build Plan

Status: **Live at https://jackjames177.github.io/ms-vocab-builder/ (Phase 4 done 2026-12-18).** Offline confirmed by the parent in Airplane Mode. Outside audit answered and fixed 2026-12-18 (`content/audit-response.md`). Next: the Phase 5 10-card kid test. The batch exports (`content/batch-01.md` … `batch-08.md`) still await the parent's read. Phases 0–3 done and approved 2026-12-18 (see "Change of plan" for the switch to the parent's word list).

Project rules (non-negotiables, rename points, audience rules, content
process) live in `CLAUDE.md`. This file records the decisions and the phase
plan.

## Decisions locked

| Question | Answer | Why |
|---|---|---|
| Student | Currently in 6th grade | Grade-6 words turned out to be too easy, so the deck starts with the parent's list instead (see "Change of plan") |
| Device | Shared family iPad | Progress is saved per device, so all studying happens on the iPad. Because it's shared with the SAT app, the separate storage key and a clearly different icon matter more |
| Deck size | 400 words: the parent's 200 (167 core, 33 stretch), then 200 school words | *Changed 2026-12-18 from 300 by grade band.* The parent's 200 are all introduced by mid-April even on weekdays only; see "Change of plan" |
| Word order | Tier first: core, stretch, then school; shuffled within each tier | The parent's words have a deadline next fall, so they come first |
| Grade buttons | 3: **Missed it / Got it / Easy** | Engine unchanged; the UI maps them to `again` / `good` / `easy`. Dropping `hard` cut the time to introduce the full deck from ~6 to ~4 months in simulation, and three choices are faster and more honest at 12 |
| Audio | Tap-to-hear pronunciation, on-device voices only | iPad has offline voices. Only voices with `voice.localService === true` are used; the button is hidden on any device without one, so the app still makes no network calls. Plays only when tapped |
| Quiz mode | **Fill-in-the-blank in v1** (typed answer, checked by the app); no multiple choice | *Changed 2026-12-18.* He scores well on multiple choice already, so it shows little. Typing the word into a sentence is production in context, and the app grades it, so a rushed "Got it" can't count as knowing a word |
| Hosting | GitHub Pages, new public repo **`JackJames177/ms-vocab-builder`** | Live address: `https://jackjames177.github.io/ms-vocab-builder/`. Same setup as the SAT app, which has deployed green on all 3 pushes and is still serving. See "Hosting" below |

### Defaults (approved with the plan; change any of these)

| Setting | Value | Note |
|---|---|---|
| Cards per day | 20 | From `CLAUDE.md`. Phase 1 re-runs the simulation to confirm it |
| New words per day | 5 | From `CLAUDE.md`. In practice reviews take most of the budget, so the real average is ~2.5 new words a day |
| Longest interval | 180 days (unchanged from SAT) | No exam date here. A word that's known returns about twice a year, which suits a deck meant to last through 8th grade |
| Introduction order | Core → stretch → school, deterministic shuffle within each tier | From `CLAUDE.md` |
| Home-screen name | **Word Builder** | Short enough that iOS won't cut it off, and doesn't say "middle school" on the home screen |
| Icon | White **W** on a warm coral/orange tile | Easy to tell apart from the SAT app's white V on indigo, side by side on the shared iPad |
| Storage key / export tag | `ms-vocab/v1` / `ms-vocab` (file: `word-builder-progress-<date>.json`) | Required by `CLAUDE.md`; both must differ from the SAT app's. Tests check both |

## Change of plan (2026-12-18): the parent's word list

The parent runs a separate learning project for the student. It supplied a
200-word list targeting two specific skills: working out meaning from word
parts, and choosing the most precise word. The source CSV includes teaching
notes about the student, so it lives in `private/` (gitignored) and never
enters the repo; only the words, their roots, and rewritten definitions do.

**What changed:**
- **Composition.** The parent's 200 (167 core, 33 stretch) are tiers 1–2.
  200 school words are tier 3: 151 kept from the grade 7–8 draft, plus 49
  new. The new ones include 9 that share a root with one of the core
  families. Dropped from the draft:
  - grade 6, as too easy;
  - 31 words already on the parent's list;
  - 5 from the same word family as one of the parent's words (credibility,
    resilience, approximately, plausible, distinct);
  - 3 near-duplicates (proponent, reinforce, sufficient);
  - 11 a 6th grader already uses (deny, occur, refer, …).
- **Two examples per word**, in different settings. The card shows one.
  Fill-in-the-blank uses the other, so he can't answer from memory of the
  sentence.
- **Roots on the card.** The card shows the word's parts and any family
  members already learned. A school word that shares a root ("perspective"
  after "retrospect") arrives months later, so the card points back to a
  root he knows. That is a light version of "teach a root, then test it on a
  new word". The full version suits the practice packets better.
- **Precision sets on the card.** For perilous / precarious / hazardous and
  the 13 other sets, the card lists every member and how it differs. Set
  members are never each other's confusables.
- **Multiple meanings:** the primary is the meaning to learn. The familiar
  sports meaning is a second sense, the anchor.

**Advice from the learning project, and how the app answers it:**

| Advice | In the app |
|---|---|
| Spaced review, no timer, reward accuracy, block skipping | Already true. The grade buttons appear only after the reveal |
| Make him produce answers | Fill-in-the-blank (Phase 2b). Typed definitions are not graded: an offline app can't fairly judge a written definition |
| Context in more than one setting | Two examples per word |
| Teach a root, then test it on a new word | Root parts and known family on the card; root-transfer exercises stay in the packets |
| Pick the most precise word | Precision-set panel on the card. A "which fits best" mode is possible later |

**Load, re-simulated at 400 words** (20 cards/day, 5 new/day, 3 seeds):

| | Busy day | Parent's 200 introduced by | All 400 introduced by |
|---|---|---|---|
| Every day | 27 cards | day 63–70 (mid-March) | day 180–194 |
| Weekdays only | 27 cards | day 103–109 (mid-April) | day 297–305 |

By October, about 155 of the 167 core words have reached a review interval
of three weeks or more, on either schedule. The old bar of "every word
introduced within 270 days" fails at 400 words on weekdays only. The load
test now checks two bars instead:
- the parent's 200 words within 150 days;
- every word within 365 days.

A 350-word deck would meet the old bar (weekdays: day 243–248) at the cost of
50 school words.

## Evidence: load simulation at kickoff

I ran the real SAT engine (`schedule`, `buildQueue`, in-session re-showing of
missed words) on a scratch copy, with no changes to it. The recall model is
deliberately cautious for an 11–12-year-old: 35% miss on first sight, 25% on the
first review, falling to 12% once a word has been recalled 3 times. Each
scenario is the mean of 5 seeded runs. Minutes assume about 12 seconds per card.

| Scenario (300 words, 5 new/day, 20 cards/day) | All 300 introduced by | Busy day (90th percentile) | Peak deferred reviews |
|---|---|---|---|
| 4 buttons, studies daily | day 169–194 (~6 months) | 27 cards, ~5½ min | 16 |
| 4 buttons, 5 days a week | day 272–345 (~10 months) | 27 cards | 46 |
| **3 buttons (chosen), studies daily** | **day 115–129 (~4 months)** | **26 cards, ~5 min** | **13** |
| **3 buttons (chosen), 5 days a week** | **day 182–212 (~6½ months)** | **27 cards** | **49** |
| 3 buttons that drop Easy instead, daily | day 213–247 (~7½ months) | 27 cards | 21 |
| 450-word deck, 4 buttons, daily | not all introduced by day 270 | 27 cards | 18 |

What this means:

- **Session length is set by the 20-card budget, not the deck size.** A busy
  day is about 26 cards including re-shown misses, roughly 5 minutes.
- **The deck size sets how long new words keep coming.** With 300 words
  studied daily from early January, the last new word arrives around May. On a
  5-days-a-week habit, around July.
- **Skipping days costs time, not overload.** Reviews missed on days off are
  deferred and the backlog drains. New words pause on heavy days, so sessions
  never spiral.
- **The modelled cost of dropping Hard:** the model treats "sort of knew it" as
  a success, so the simulation can't show the downside. A half-known word
  tapped "Got it" comes back a little later than ideal. If the kid test shows
  frequent misses on words marked Got it, Phase 6 is where we'd revisit this.

The kickoff scripts were throwaway. Phase 1 rebuilds the simulation inside
this project, where it can be re-run.

## Hosting

**GitHub Pages stays the right host.** I checked Claude's own publishing
(Artifacts), since that is the main change since the SAT build. It doesn't
fit this app:

- **No offline use and no home-screen app.** Artifact pages run in a sandboxed
  frame on claude.ai, and service workers are refused. A service worker is
  what makes the app install to the iPad home screen and work with no
  internet.
- **Progress isn't safe there.** Claude's own publishing rules say browser
  storage in an artifact "may be missing or throw" and must never hold "state
  that must last". Spaced-repetition progress is exactly that kind of state.
  The alternative it offers, a hosted database, would put a child's study data
  on a server. That breaks the no-backend rule.
- **No export file.** Artifacts block downloads, so the backup/move-devices
  export wouldn't work.
- **Wrong front door.** The child would open it through claude.ai, under a
  Claude account, rather than from a plain web address.

The other realistic option is a different static host (Cloudflare Pages,
Netlify). It would give the app its own web address, and with it fully separate
storage. It would also allow a private repo. It isn't worth a new account,
though: the storage-key rename already prevents the two apps from colliding.
Keeping both apps on one proven, tested deploy path is simpler for you to
maintain. Revisit this only if you want the code private.

In plain terms, GitHub Pages works like this: the code lives in a public
GitHub repository. Every time a change is pushed, GitHub runs the tests on its
own computers. If they all pass, it builds the app and publishes it at the web
address. A failing test means nothing gets published.

## Phase 1 results (2026-12-18)

**Tests:** 215 passing, 2 skipped (12 files). The 164 SAT engine tests all
still pass; 3 had the SAT default of 10 new words hard-coded and now read the
setting instead. The 2 skipped checks need the full deck and switch on in
Phase 2 (see below). `npm run build` is clean.

**Renames, all verified:**
- storage key `ms-vocab/v1`, with tests that it differs from the SAT key and
  never reads or touches the SAT app's saved progress;
- export tag `ms-vocab`, with a test that the SAT app's export file is rejected
  with "That file is from the SAT Vocab app";
- package name, manifest, page title, home-screen title, README, icon, and
  dev ports (5175 / 4175).

**Kid UI:**
- three buttons, mapped to `again` / `good` / `easy` and tested;
- `tier` is now the grade band (6 / 7 / 8); Browse shows "Gr 7" etc.;
- a "Similar / Opposite" line on the back of the card (new optional
  `antonyms` field);
- the tap-to-hear speaker;
- Settings choices 15–40 cards and 3–10 new words;
- "Keep studying" batches halved (5 new, 15 practice, 10 overflow).

**Pronunciation, checked in the browser with the real Apple voice list (180
voices):**
- it picked Samantha (on-device, en-US);
- it skipped the novelty voices ("Bad News", "Zarvox", "Grandpa" and others);
- tapping spoke the word without revealing the answer;
- the page made no off-site requests.

Still to confirm on the iPad itself in Phase 5.

**Validator, new kid checks:**
- definition 12 words or fewer;
- example 40–140 characters;
- readability (below);
- banned topics (violence, death, romance, substances, adult world, politics,
  brands);
- antonym rules;
- grade bands 6/7/8.

A deliberately bad test entry tripped all of them, each naming the word and
the problem.

**Readability rule, calibrated:**
- **Problem with the planned rule:** grade 7 or below on each definition and
  example separately failed 5 of the 15 placeholder definitions. One was
  "important enough to make a difference" (grade 8.4). On a 6-word phrase,
  two everyday 3-syllable words decide the score, because Flesch-Kincaid is
  a passage measure.
- **What the check does instead:** it scores each card as the student reads
  it, definition then example, leaving out the headword itself. Every card
  must be grade 8 or below, and the deck must average grade 6 or below.
- **Evidence:**
  - the placeholder cards average 4.8, maximum 7.2;
  - a deliberately adult card scores 23.8.
- **Accepted 2026-12-18;** `CLAUDE.md` now states this rule and why.

**Load simulation (`npm run sim`, part of `npm test`):** it runs the real
engine and the three-button mapping at the defaults. The model is the same
cautious one as at kickoff; the deck is 300 words and there are 3 seeds.

| | Every day | Weekdays only |
|---|---|---|
| Busy day (90th pct) | 26 cards, ~5 min | 26 cards, ~5 min |
| Heaviest day | 37 cards | 32 cards |
| All 300 introduced by | day 112–127 | day 180–201 |
| Longest backlog | 5 study days | 9 study days |
| Pass bar | busy ≤ 30, backlog ≤ 10, all introduced ≤ 270 days | same |

All pass. Raising the defaults to 40 cards / 10 new made the busy day 45–48
and failed the tests, so the gate works. The tightest margin is the weekday
backlog: 9 of 10, because each Monday starts with the weekend's reviews.

**Screens checked:**
- sizes: 375×812, iPad portrait 768×1024, and iPad landscape 1024×768;
- both light and dark;
- Today, a session (front, back, a missed word re-shown, two-meaning card),
  summary, Keep studying, Browse, Stats, and Settings.

Changes this needed:
- the content column is capped at 680px on tablets, with backgrounds still
  edge to edge;
- the card text steps up a size on tablets;
- the app accent is coral, matching the icon;
- dark-mode buttons use dark text, because white on the light coral measured
  2.3:1 (now 7.8:1);
- grade-button greens and blues are darkened so white labels clear about
  5:1;
- the manifest orientation is `any`, so the app rotates on the iPad.

**Placeholder deck:** 15 entries, 5 per band, in
`src/data/words/00-placeholder.json`. They exercise every field. Phase 2
deletes them unless they make the approved headword list.

## Phases

| # | Phase | Output | Done when |
|---|---|---|---|
| 0 | Kickoff | This plan | Parent approves it |
| 1 | Copy, rename, adapt | Working app with a placeholder deck, all renames, the kid UI, a validator and a simulation | All tests green; rename tests pass; simulation passes; screenshots at iPad and phone sizes |
| 2 | Content | 400 words in 8 batches of 50 | Every batch passes the validator and overlap audit; parent has reviewed the exported text |
| 2b | Fill-in-the-blank | Reviews where he types the missing word; the app grades it | Built after batch 1, tested on real words; load re-simulated with slower typed cards (**done 2026-12-18**) |
| 3 | Tone pass | Whole-deck read as a 6th grader; outside audit | Every audit point accepted or declined with a reason |
| 4 | Deploy | New public repo and live site | Live, works offline, SAT app's progress confirmed untouched |
| 5 | Kid test | First real use on the iPad | 10-card hesitation check done and fixes shipped |

### Phase 1 — Copy, rename, adapt

1. Copy `../sat-vocab` into `ms-vocab/`, leaving out `.git`, `node_modules`,
   `dist`, `dev-dist`, and the SAT word batches. `npm install`, then confirm
   the engine tests pass before changing anything.
2. Apply every rename point in `CLAUDE.md`: storage key, export envelope type,
   filename, and error message (plus `transfer.test.ts`). Also package name,
   manifest, `index.html` metadata, README, and the icon. New tests:
   - the storage key is not `sat-vocab/v1`;
   - an SAT export file is rejected by this app's import.
3. Audience changes, UI and data only. The engine stays unchanged:
   - three grade buttons mapped to `again` / `good` / `easy`, with a test of
     the mapping;
   - `tier` becomes the grade band (6 / 7 / 8), with introduction order
     grade-first;
   - an optional `antonyms` field, shown on the card;
   - the tap-to-hear button, offline voices only, hidden when none exist;
   - Settings choices sized around 20 cards and 5 new words.
4. Kid-specific validator checks in `src/data/words.test.ts`, on top of the
   SAT checks:
   - definition ≤ 12 words and never contains the word itself;
   - example ≤ 140 characters;
   - Flesch-Kincaid grade ≤ 7 on definitions and examples;
   - a banned-topics word list (adult world, violence, romance, alcohol,
     brands);
   - band counts of 100 / 100 / 100;
   - the introduction-order test rewritten against this deck's own
     confusables.
5. Load simulation as `npm run sim`, at the chosen defaults, for daily and
   5-days-a-week study. Pass bar:
   - a busy day stays at or under 30 cards;
   - deferred reviews always drain;
   - all 300 words are introduced within the school year at 5 days a week.
6. Verify in the browser at iPad portrait (768×1024), iPad landscape, and
   375×812, each in light and dark.

### Phase 2 — Content (8 batches of 50)

1. **Headword list first.** It's cheap to change a list and expensive to
   rewrite finished entries.
   - The approved list is `src/data/headwords.json`; its review page is
     `content/headwords.md`.
   - The parent's 200 words are approved as supplied. The 200 school words
     were approved 2026-12-18.
   - The validator checks every deck word against the list: tier, part of
     speech, root family, precision set, and planned second meaning.
2. Batches 01–04 are the parent's list, 05–08 the school words, alphabetical
   within each. Every entry follows the `CLAUDE.md` audience rules.
3. Each batch must pass the validator and the overlap audit
   (`npm run audit`) before the next starts.
4. Export each batch as a text file for review (`content/batch-NN.md`).
5. When batch 08 lands, set `DECK_COMPLETE = true` in `src/data/words.ts`.
   That switches on the full-deck checks, which must pass:
   - tier counts;
   - every approved word written;
   - every confusable written;
   - confusable pairs kept out of the same day's new words.

*All 8 batches written 2026-12-18; `DECK_COMPLETE` is on:*
- The full-deck checks all pass: tier counts 167/33/200, every approved word
  written, every confusable in the deck, and look-alikes kept off the same
  day. That's 80 of 80 data tests and 236 of 236 in the whole suite.
- Readability averages grade 4.0 across 854 passages: every card, second
  example, and extra meaning. The hardest card is grade 8.0, on the cap.
- The overlap audit failed three times while writing, and each failure was
  fixed by rewording: *extract*/*retract*, *phase*/*transition*,
  *objective*/*subjective*. It now lists 6 pairs at 50%, all kept on
  purpose. Each batch's notes say what was reworded and why.
- 47 words carry a second meaning, 114 carry a root, and 42 are in precision
  sets.
- The validator gained one allowance: a root may show an older spelling
  ("spec" in *speculate*, for the *spect* family) rather than faking the
  key's spelling into the word parts.
- Words whose stress shifts with the meaning are listed for Phase 5:
  *attribute*, *contrast*, *articulate*, *deliberate*, *elaborate*.

### Phase 2b — Fill-in-the-blank mode

Built 2026-12-18. On by default; Settings → Review style switches it off.
The parent chose to keep it on after seeing the load numbers below
(2026-12-18).

**The card.** The word's `example2` sentence with the word blanked out, and
its main definition as the clue. Several words can fit one sentence, so the
clue says which one we want. The blank is a fixed width, so its length
doesn't give the answer away. He types the word and taps Check. Afterwards
the card shows the same back as a flashcard: meanings, examples, related
words, word parts. The speaker button stays hidden until he has answered,
since hearing the word would give it away.

**What counts as right** (`src/data/fill.ts`), checked in this order:

1. Any form of the word (*conceded*, *concedes*, *concede*): right.
2. A word on the card's Similar list (*plentiful* for *abundant*): not
   marked wrong. "Fits the meaning, but it's not the word we're looking
   for." He tries again.
3. A different deck word (*omit* for *emit*): wrong, and the card says what
   the word he typed means. This check comes before spelling, so a near-miss
   that is really another word is never forgiven.
4. A small spelling slip: right, and the card shows what he wrote. No slip
   allowed under 5 letters, 1 for 5–8 letters, 2 for 9 or more. A swap of two
   neighbouring letters counts as one slip.
5. Anything else: wrong.

**Which cards are fill-in** (`src/lib/cardMode.ts`):
- A word must be recalled twice in a row first, which is about four days
  after meeting it. New words and the first two reviews are flashcards.
- A word missed earlier in the same session comes back as a flashcard.
- A miss resets the count, so the word goes back to flashcards until he gets
  it twice again.

**Grades** (`src/lib/grades.ts`). These go through the same `schedule()`.
There is no engine change.

| He… | Grade | Why |
|---|---|---|
| Types it right | Easy | Producing the word from a sentence is stronger evidence than tapping "Got it" |
| Types it right, with a slip | Got it | He knows the word, not quite its spelling |
| Gets it wrong, taps **Missed it** | Again | He'd forgotten it. It resets and comes back this session |
| Gets it wrong, taps **I knew what it meant** | Hard | He recognised it but couldn't produce it. It takes a small step forward, with no reset |

Hard appears only here. The flashcard leaves it out because it gets tapped
for "not sure". After a wrong answer, the worst Hard can do is grade a
forgotten word Hard, which still brings it back within about a week.

**Why this design: load simulation, weekdays only, 3 seeds.** This is the
worst-case schedule. Typed cards are costed at 25 seconds and flashcards at
12.

| Design | Busy day | Parent's 200 by day | All 400 by day | Longest backlog | Mastered at 1 yr |
|---|---|---|---|---|---|
| Flashcards only | 5.4 min | 103–109 | 297–305 | 8 | 368–375 |
| First try: fill-in from 1st recall; right = Got it, wrong = Missed it | 10.3 min | 264–291 | never | 31 | 138 |
| Same, only once the interval is ≥ 21 days | 6.7 min | 109–122 | never | 18 | 299 |
| Same, every other review | 8.0 min | 124–145 | never | 19 | 233 |
| **Built: from 2nd recall; right = Easy; wrong = his choice** | 8.7 min | 94 | 228–234 | 4 | 389–392 |
| Built, if he always taps Missed it | 9.3 min | 109–115 | 278–313 | 9 | 369–381 |

The first try failed because typing is harder than recognising. More misses
and no Easy meant more lapses and more resets, until reviews crowded out new
words for good. Spacing fill-in out, by interval or alternate reviews, only
slowed the collapse. Two changes fixed it:
- a right typed answer counts as Easy, because it is better evidence than a
  tap;
- a wrong one he recognised doesn't reset the word.

With those, fill-in beats flashcards alone on every measure except time: the
parent's 200 words arrive about two weeks sooner, the whole deck about ten
weeks sooner, and more words are mastered. The cost is 3 to 4 more minutes on
a busy day.

`src/sim/load.test.ts` now checks four schedules against every bar, including
a new one: a busy day of 10 minutes or less. The four are every day,
weekdays, weekdays with "always Missed it", and weekdays with flashcards only.
The always-Missed-it case is the closest to its bars: 30 of 30 cards, and a
backlog of 9 of 10 days.

**Known limits**
- Similar words are matched with regular endings only. *Led* for *conduct*
  (Similar: *lead*) is marked wrong rather than offered a retry. He can still
  tap "I knew what it meant".
- iOS may not raise the keyboard by itself when the next fill-in card
  appears. If it doesn't, he taps the box. Checked on the iPad in Phase 5.

### Phase 3 — Tone pass

1. Read all 400 entries as a 6th grader would:
   - consistent voice;
   - no adult-world settings;
   - no definition harder than its word;
   - examples where the clue actually gives the meaning away.
2. Export the full deck for an outside audit. Accept or decline each point
   with a reason.

**Step 1 results (2026-12-18).** Full record: `content/tone-pass.md`.

- **How:** four independent readers took 100 words each, reading as a 6th
  grader. A script checked the whole deck for definition shape, adult-world
  terms, deck words used inside definitions, and repeated names, settings and
  openings. Each finding was checked against the entry before anything
  changed.
- **Changed:** 155 changes across 135 words.
  - 11 factual errors, such as momentum called a force, a butterfly leaving
    a cocoon, and the seesaw balance.
  - A real movie's plot.
  - 16 definitions.
  - About 75 fill-in sentences that used another meaning, let a plainer word
    fit, or had no clue.
  - About 20 tone fixes.
  - About 20 Similar and Opposite lists.
  - Two look-alike pairs that were near-synonyms.
- **Settings:** anime went from no examples to 6, fantasy football from 3 to
  5.
- **App fix:** fill-in now counts every form of a Similar word as a retry
  ("chased", "led", "putting off"). After a retry it shows the first letter.
- **Declined:** 4 suggestions, with reasons in the record.
- **Checks:** 276/276 tests pass. Deck readability averages grade 4.1, with
  no card above grade 8. The overlap audit shows the same six reviewed pairs.
- **Approved by the parent and added (2026-12-18):** five words gained a
  second meaning used in class, so 52 words now have one. *primary*'s fill-in
  sentence was reworded so "primary source" isn't also used for the main
  meaning.
  - *factor*: math factors.
  - *coordinate*: a point's coordinates.
  - *primary*: a primary source.
  - *manipulate*: a manipulated variable.
  - *proportion*: equal ratios.

**Step 2:** `npm run export -- all` writes `content/deck-for-audit.md`. It
holds all 400 words A–Z, with a brief for the reviewer at the top: the
reader, the rules, what to look for, and how to report.

**Step 2 results (2026-12-18).** Every point is accepted or declined with a
reason in `content/audit-response.md`. The audit report itself stays in
`private/`.

- **P1:** all 29 accepted, as the parent approved. irony, validate and dense
  use different wording than the audit suggested; the record says why.
- **P2:** 37 of 52 accepted, where the old definition said something false
  (only, always, slowly). The other 15 were declined as shades of meaning or
  already matching the dictionary.
- **P3:** two accepted: theory's everyday meaning, and appreciate's fill-in
  sentence. Ten declined to keep cards short, as the parent asked.
- **App fix:** in fill-in, another word from the card's set that isn't its
  opposite ("ample" for "abundant") gets "close, but a more precise word fits
  here" and another try, not a miss. Hints give a second letter when his word
  starts the same way as the answer.
- **Checks:**
  - 280/280 tests pass.
  - Every card reads at grade 8 or below; the deck averages 4.14.
  - The look-alike audit flags 6 pairs: theory/hypothesis is in on purpose,
    and abundant/adequate is out.
  - Browser checks at 375×812, light and dark, passed.

### Phase 4 — Deploy (needs your OK first)

1. **I'll ask before creating the repo**, because it's public.
2. `git init` in `ms-vocab/`, using the repo-local noreply identity.
3. `gh repo create JackJames177/ms-vocab-builder --public`, enable Pages with
   GitHub Actions, then push. The copied workflow derives the base path from
   the repo name.
4. Verify on the live site:
   - it loads;
   - it works offline with the network cut;
   - a study session saves under `ms-vocab/v1`;
   - a browser that already has SAT progress still has it, byte-for-byte,
     after using the new app.

**Results (2026-12-18).** Repo: https://github.com/JackJames177/ms-vocab-builder.

- **Before publishing:** I scanned every committed file, the icon files'
  hidden data included. It looked for the child's name, test names and
  scores, the parent's email and name, and paths on this Mac. Nothing was
  found. `private/` is ignored by git. The commit uses the noreply address.
- **Deploy:** GitHub ran all 16 test files, built the app and published it.
  The live app file is byte-identical to a local build for the same address.
- **Loads:** yes, at 375×812.
- **Offline:** proven on the production build with its server stopped: the app
  still loaded from the offline helper's copy. On the live site, every file
  on the offline helper's list downloads cleanly, so it can install. The
  Claude browser pane refuses service workers on outside sites (the SAT app
  shows the same error there), so the parent ran the live check: **it works
  in Airplane Mode** (2026-12-18).
- **Saves under `ms-vocab/v1`:** a 5-card live session saved 5 words and 1
  session there.
- **SAT progress untouched:** SAT progress made first (2 words, 1 session)
  had the same SHA-256 fingerprint after the Word Builder session, and the
  SAT app still showed it. The test data was removed afterwards and the
  browser left as found.
- **Left for later:** GitHub warns that the workflow's actions target
  Node.js 20, which it now runs on Node.js 24. It isn't failing. Moving to
  newer action versions is a small follow-up, and the SAT app's workflow has
  the same warning.

### Phase 5 — Kid test

1. On the iPad, open the live address in Safari, **Add to Home Screen first**,
   then study from the icon. iOS keeps a home-screen app's storage separate
   from Safari's, so progress made in a Safari tab wouldn't carry over.
   Then turn on Airplane Mode and open it from the icon: this is the live
   offline check the browser pane couldn't do. **Done 2026-12-18: works in
   Airplane Mode.**
2. Run the 10-card hesitation check from `CLAUDE.md`. Fix the entries where
   the child hesitates.
3. After a week or two of use, decide:
   - whether a "which fits best" choice mode would help with precision sets;
   - whether 20 cards/day is right;
   - whether "Got it" is being tapped on words they then miss.

## Later (not v1)

- **Grow the deck.** Adding batches doesn't touch existing progress.
- **A "which fits best" mode** for precision sets, if the kid test points to
  it. Multiple choice on definitions is not planned: he already does well on
  it.

## Known risks

- **Shared iPad.** Two vocab apps on one device. Different storage keys,
  export types, names, and icons keep them apart, and Phase 4 checks this on
  the live site.
- **Install before studying.** Covered in Phase 5 instructions.
- **Readability scores are noisy on one-line text.** Flesch-Kincaid can
  misjudge a 10-word definition. It's a gate, but the human review in Phases 2
  and 3 is the real check. If it rejects a clearly fine entry, I'll flag it
  rather than contort the wording.
- **Definition accuracy.** A memorized wrong definition is worse than no
  card. Uncertain entries get flagged for your review rather than shipped.
- **Pronunciation of stress-shifting words.** Content, advocate, attribute,
  conduct, deliberate, elaborate and articulate change stress with meaning,
  and *coordinate* ends differently as a noun. The speaker says one form. Checked on the iPad in Phase 5.
- **Self-grading while rushing.** Flashcard grades are self-reported. Phase
  2b's fill-in-the-blank gives the scheduler grades the app checked itself,
  about half of all cards once the deck is underway. The one self-graded
  choice left on a fill-in card comes after a wrong answer, and its worst
  case is simulated.
