// Renders the app icon set from inline SVG. Run with `npm run icons`.
//
// The "W" is drawn as an explicit path rather than text so rendering does not
// depend on which fonts happen to be installed on the machine doing the build.
// Colour and letter deliberately differ from the SAT app's white V on indigo,
// so the two apps are easy to tell apart on a shared home screen.
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const OUT = new URL('../public/', import.meta.url)

const BG_TOP = '#f2683c'
const BG_BOTTOM = '#7a2414'

/** @param {number} scale 1 = fills the tile, 0.68 = padded for maskable safe zone */
const svg = (scale) => {
  // W outline traced clockwise from the top-left outer corner; symmetric
  // about x = 256.
  const pts = [
    [104, 150],
    [164, 150],
    [204, 302],
    [236, 196],
    [276, 196],
    [308, 302],
    [348, 150],
    [408, 150],
    [338, 380],
    [288, 380],
    [256, 278],
    [224, 380],
    [174, 380],
  ]
  const d =
    pts
      .map(([x, y], i) => {
        const sx = 256 + (x - 256) * scale
        const sy = 265 + (y - 265) * scale
        return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`
      })
      .join(' ') + ' Z'

  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${BG_TOP}"/>
      <stop offset="1" stop-color="${BG_BOTTOM}"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <path d="${d}" fill="#ffffff"/>
</svg>`
}

await mkdir(OUT, { recursive: true })

const standard = Buffer.from(svg(1))
const maskable = Buffer.from(svg(0.68))

const targets = [
  ['icon-192.png', standard, 192],
  ['icon-512.png', standard, 512],
  ['icon-maskable-512.png', maskable, 512],
  // iOS home screen. Rendered at 180px and never masked, so it uses the
  // standard artwork.
  ['apple-touch-icon.png', standard, 180],
]

for (const [name, source, size] of targets) {
  await sharp(source).resize(size, size).png().toFile(fileURLToPath(new URL(name, OUT)))
  console.log(`wrote public/${name} (${size}x${size})`)
}

// Favicon stays vector — browsers scale it better than a 32px PNG.
await writeFile(new URL('favicon.svg', OUT), svg(1))
console.log('wrote public/favicon.svg')
