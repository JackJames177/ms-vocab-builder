/**
 * Browser file I/O for progress export/import.
 *
 * These wrap DOM APIs that don't exist under the test runner, which is why they
 * live apart from the pure serialize/parse logic in srs/transfer.ts.
 */

/** Trigger a download of `text` as a file named `filename`. */
export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoke on the next tick; revoking synchronously can cancel the download in
  // some browsers before it has started.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** Open the system file picker and resolve with the chosen file's text. */
export function pickTextFile(accept = 'application/json,.json'): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept

    let settled = false
    const finish = (value: string | null) => {
      if (settled) return
      settled = true
      input.remove()
      resolve(value)
    }

    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return finish(null)
      const reader = new FileReader()
      reader.onload = () => finish(typeof reader.result === 'string' ? reader.result : null)
      reader.onerror = () => finish(null)
      reader.readAsText(file)
    }

    // If the user cancels the picker there is no reliable 'cancel' event across
    // browsers; the promise simply never resolves, which is fine — no import
    // happens and nothing is left in a broken state.
    document.body.appendChild(input)
    input.click()
  })
}
