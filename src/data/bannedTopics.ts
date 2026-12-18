/**
 * Words that signal a setting or topic wrong for an 11–14-year-old reader.
 *
 * Matched as whole words, case-insensitive, against every definition and
 * example. Deliberately limited to unambiguous signals: "shot" (basketball),
 * "office" (the principal's), "election" (student council), and "crush"
 * (crushing cans) are all kid-world, so they are not here. The human review
 * in the content process is the real check; this list catches the obvious
 * slips mechanically.
 */
export const BANNED_TOPICS: Record<string, readonly string[]> = {
  violence: [
    'kill', 'kills', 'killed', 'killing', 'murder', 'murdered', 'gun', 'guns',
    'rifle', 'bomb', 'bombs', 'stab', 'stabbed', 'weapon', 'weapons', 'war',
    'wars', 'shooting', 'shooter',
  ],
  death: ['died', 'death', 'funeral', 'suicide', 'corpse'],
  romance: [
    'kiss', 'kissed', 'kissing', 'boyfriend', 'girlfriend', 'romance',
    'romantic', 'dating', 'flirt', 'flirted',
  ],
  substances: [
    'alcohol', 'beer', 'wine', 'vodka', 'whiskey', 'drunk', 'cigarette',
    'cigarettes', 'tobacco', 'vape', 'vaping', 'drug', 'drugs', 'marijuana',
  ],
  'adult world': [
    'mortgage', 'mortgages', 'audit', 'audits', 'auditor', 'taxes', 'lawsuit',
    'salary', 'salaries', 'paycheck', 'investor', 'investors', 'shareholder',
    'shareholders', 'employee', 'employees', 'employer', 'ceo', 'bankruptcy',
  ],
  politics: [
    'politics', 'political', 'politician', 'politicians', 'senator', 'congress',
    'democrat', 'democrats', 'republican', 'republicans', 'legislation',
  ],
  // Fantasy football is a welcome setting; betting on it is not.
  gambling: [
    'bet', 'bets', 'betting', 'gamble', 'gambling', 'gambler', 'wager', 'wagered',
    'casino', 'jackpot', 'lottery', 'sportsbook',
  ],
  brands: [
    'nike', 'adidas', 'iphone', 'ipad', 'minecraft', 'fortnite', 'roblox',
    'xbox', 'playstation', 'nintendo', 'coca', 'pepsi', 'mcdonald', 'starbucks',
    'youtube', 'tiktok', 'instagram', 'snapchat', 'google', 'lego', 'disney',
    'pokemon', 'netflix', 'walmart',
    // Real leagues and shows: sports and anime settings stay generic.
    'nfl', 'nba', 'mlb', 'nhl', 'espn', 'naruto', 'goku', 'pikachu',
  ],
}

const LOOKUP: ReadonlyMap<string, string> = new Map(
  Object.entries(BANNED_TOPICS).flatMap(([topic, terms]) => terms.map((t) => [t, topic])),
)

/** Every banned term in `text`, as "term (topic)". Empty when the text is clean. */
export function bannedTermsIn(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((t) => LOOKUP.has(t))
    .map((t) => `${t} (${LOOKUP.get(t)})`)
}
