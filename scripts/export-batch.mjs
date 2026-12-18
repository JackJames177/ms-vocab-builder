// Export the deck as review pages. Reads the batch JSON as written, so each
// page shows exactly what the app will show.
//
//   npm run export -- 01    content/batch-01.md, one batch with its notes
//   npm run export -- all   content/deck-for-audit.md, all 400 words with a
//                           brief for an outside reviewer
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const TIER = { 1: 'core', 2: 'stretch', 3: 'school' }
const arg = (process.argv[2] ?? '').trim()

function load(n) {
  return JSON.parse(readFileSync(`src/data/words/${n}.json`, 'utf8'))
}

function notes(n) {
  try {
    return readFileSync(`content/batch-${n}-notes.md`, 'utf8').trim()
  } catch {
    return null // No notes for this batch.
  }
}

/** One word as the card shows it, plus the fields a reviewer needs. */
function entry(w) {
  const out = [`## ${w.word}`, '', `*${w.pos} · ${TIER[w.tier]}*`, '']
  const meanings = [{ definition: w.definition, example: w.example }, ...(w.senses ?? [])]
  meanings.forEach((m, i) => {
    const num = meanings.length > 1 ? `${i + 1}. ` : ''
    const pos = m.pos ? ` *(${m.pos})*` : ''
    out.push(`${num}**${m.definition}**${pos}  `, `${num ? '   ' : ''}${m.example}`, '')
  })
  out.push(`- **Second example:** ${w.example2}`)
  out.push(`- **Similar:** ${w.synonyms.join(', ')}`)
  if (w.antonyms) out.push(`- **Opposite:** ${w.antonyms.join(', ')}`)
  if (w.root) out.push(`- **Word parts:** ${w.root.parts} (family: ${w.root.key} = ${w.root.meaning})`)
  if (w.precisionSet) out.push(`- **Set "${w.precisionSet.name}":** ${w.precisionSet.nuance}`)
  out.push(`- **Confusable with:** ${w.confusableWith.join(', ')}`, '')
  return out
}

function exportBatch(n) {
  const words = load(n)
  const out = [
    `# Batch ${n} — for review`,
    '',
    `${words.length} words, ${words[0].word}–${words.at(-1).word}. Each entry shows what the card shows,`,
    'plus the second example (used for fill-in-the-blank) and the confusable words',
    '(kept apart from it when new words are introduced; wrong answers if a quiz is added).',
    '',
    "To change one, name the word and say what's wrong; I'll rewrite it and re-run the checks.",
    '',
  ]
  // Judgment calls worth a look, kept beside the batch (content/batch-NN-notes.md).
  const n_ = notes(n)
  if (n_) out.push(n_, '')
  for (const w of words) out.push(...entry(w))
  writeFileSync(`content/batch-${n}.md`, out.join('\n'))
  console.log(`content/batch-${n}.md: ${words.length} words`)
}

function exportAll() {
  const batches = readdirSync('src/data/words')
    .filter((f) => /^\d\d\.json$/.test(f))
    .sort()
    .map((f) => f.slice(0, 2))
  const words = batches.flatMap(load).sort((a, b) => a.word.localeCompare(b.word))
  const byTier = (t) => words.filter((w) => w.tier === t).length
  const out = [
    '# Word Builder — full deck for outside review',
    '',
    `${words.length} words, A–Z: ${byTier(1)} core and ${byTier(2)} stretch words from the parent's list,`,
    `then ${byTier(3)} cross-subject school words.`,
    '',
    '## The reader',
    '',
    'A 6th grader, age 11–12, studying on a family iPad for about 5–10 minutes a',
    'day. Each card shows the word, its definition and an example. The',
    'back adds similar and opposite words, word parts, and for close neighbours',
    '("Which fits best?") how each one differs. Once a word has been recalled twice,',
    'its reviews switch to fill-in-the-blank: the **second example** with the word',
    'blanked out, and the first definition shown as the clue. He types the word.',
    '',
    '## The rules every entry was written to',
    '',
    '- **Definitions:** plain words, about 12 words or fewer, never harder than the',
    '  word itself, never using the word or a form of it.',
    '- **Examples:** two per word, in different settings, each about 140 characters',
    '  or fewer, with one clear context clue that makes the meaning guessable. The',
    '  second example uses exactly one form of the word.',
    '- **Settings a kid knows:** school, classes, sports, fantasy football, anime,',
    '  friends, family, pets, games, science, nature. No adult-world settings (jobs,',
    '  contracts, politics) and no violence, romance, alcohol, betting, or brand',
    '  names. Sports and anime stay generic: no real leagues, teams, shows, or',
    '  characters.',
    '- **Multiple meanings:** a common second meaning is listed when he will meet',
    '  it. The first meaning is the one to learn, so a meaning he already knows (a',
    '  sports "draft") is listed second.',
    '- **Readability:** each card (definition plus example) scores grade 8 or below',
    '  on Flesch-Kincaid, and the deck averages grade 6 or below.',
    '',
    '## What to look for',
    '',
    '- A definition that is wrong, misleading, too narrow, or harder than its word.',
    '- An example whose clue does not give the meaning away, or that fits the',
    '  opposite word just as well.',
    '- A second example where a different common word fits the blank as well or',
    '  better.',
    '- Anything off for this age: tone, setting, or content a parent would object to.',
    '- Factual errors.',
    '',
    'Please name the word, quote the text, say what is wrong, and suggest a fix if you',
    'have one. Each point will be accepted or declined with a reason.',
    '',
    '"Confusable with" is internal: look-alike words kept apart when new words are',
    'introduced. It does not appear on the card.',
    '',
    '---',
    '',
  ]
  for (const w of words) out.push(...entry(w))
  writeFileSync('content/deck-for-audit.md', out.join('\n'))
  console.log(`content/deck-for-audit.md: ${words.length} words`)
}

if (arg === 'all') exportAll()
else if (/^\d{1,2}$/.test(arg)) exportBatch(arg.padStart(2, '0'))
else {
  console.error('Usage: npm run export -- <batch number, e.g. 01> | all')
  process.exit(1)
}
