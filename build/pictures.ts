// Draws the pictures in public/ that need to be PNG files, from the mark, the
// shapes and the colours of the app. Run it after changing any of those:
//
//     node build/pictures.ts
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

import { shapes } from '../src/account/shapes.ts'

const from = (path: string) => fileURLToPath(new URL(path, import.meta.url))

const mark = await readFile(from('../public/favicon.svg'), 'utf8')
const font = await readFile(
  from(
    '../node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2',
  ),
  'base64',
)

/** The mark on its own, filling the given part of a white square. */
const icon = (part: number) => `
  <body style="display: grid; place-items: center; height: 100vh">
    <div style="width: ${part * 100}%; height: ${part * 100}%">${mark}</div>
  </body>`

// The four blocks of the first screen, in their light colours.
const violet = ['rgb(91 50 230 / 20%)', 'rgb(91 50 230 / 18%)']
const green = ['rgb(31 184 150 / 24%)', 'rgb(31 184 150 / 26%)']
const orange = ['rgb(255 138 31 / 26%)', 'rgb(255 138 31 / 28%)']
const blocks = [
  ['quarter', violet],
  ['circle', green],
  ['domes', orange],
  ['arch', violet],
] as const

const block = ([name, [ground, fill]]: (typeof blocks)[number]) => {
  const { path, turn } = shapes.find((shape) => shape.name === name)!
  return `
    <div style="position: relative; background: ${ground}">
      <svg viewBox="0 0 100 100" style="position: absolute; right: 0; bottom: 0; height: 86%; fill: ${fill}">
        <path fill-rule="evenodd" d="${path}" transform="rotate(${turn} 50 50)" />
      </svg>
    </div>`
}

const preview = `
  <body style="display: flex; height: 100vh">
    <div style="display: flex; flex: 1; flex-direction: column; justify-content: center; gap: 56px; padding-left: 72px">
      <div style="display: flex; align-items: center; gap: 24px; font-size: 52px; font-weight: 900; letter-spacing: -0.025em">
        <div style="width: 72px; height: 72px">${mark}</div>
        FairShare
      </div>
      <div style="font-size: 74px; font-weight: 700; line-height: 1.1; letter-spacing: -0.03em">
        Share costs.<br />End up square.
      </div>
    </div>
    <div style="display: grid; width: 560px; grid-template: 1fr 1fr / 1fr 1fr; gap: 4px">
      ${blocks.map(block).join('')}
    </div>
  </body>`

const pictures: [file: string, width: number, height: number, html: string][] =
  [
    ['preview.png', 1200, 630, preview],
    // Phones round the corners of these, which the mark can take.
    ['apple-touch-icon.png', 180, 180, icon(1)],
    ['icon-192.png', 192, 192, icon(1)],
    ['icon-512.png', 512, 512, icon(1)],
    // Cut to a circle or another outline, so the mark stays well inside.
    ['icon-maskable-512.png', 512, 512, icon(0.56)],
  ]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [file, width, height, html] of pictures) {
  await page.setViewportSize({ width, height })
  await page.setContent(`<!doctype html>
    <style>
      @font-face { font-family: Schibsted; src: url(data:font/woff2;base64,${font}); font-weight: 400 900 }
      body { margin: 0; overflow: hidden; color: #17171c; background: #ffffff; font-family: Schibsted }
      svg { display: block; width: 100%; height: 100% }
      body > div > div > svg { width: auto }
    </style>
    ${html}`)
  await page.evaluate('document.fonts.ready')
  await page.screenshot({ path: from(`../public/${file}`) })
}
await browser.close()
