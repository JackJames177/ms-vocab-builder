export type Tab = 'today' | 'browse' | 'stats' | 'settings'

const TABS: { id: Tab; label: string; path: string }[] = [
  // Card stack: a front card with a second card peeking out behind it
  { id: 'today', label: 'Today', path: 'M3 8h14v11H3z M7 8V5h14v11h-4' },
  // List
  { id: 'browse', label: 'Browse', path: 'M4 7h16 M4 12h16 M4 17h10' },
  // Bar chart
  { id: 'stats', label: 'Stats', path: 'M6 19V11 M12 19V5 M18 19v-6' },
  // Sliders
  { id: 'settings', label: 'Settings', path: 'M4 9h16 M4 15h16 M9 6v6 M15 12v6' },
]

export function TabBar({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.id}
          className="tabbar__item"
          aria-current={active === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={t.path} />
          </svg>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
