import type { ReactNode } from 'react'

/**
 * Standard screen frame: a sticky header that clears the notch, plus a
 * scrollable body that clears the tab bar and home indicator.
 */
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="screen">
      <header className="screen__header">
        <h1>{title}</h1>
      </header>
      <main className="screen__body">{children}</main>
    </div>
  )
}
