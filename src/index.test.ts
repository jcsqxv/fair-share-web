import { describe, expect, it } from 'vitest'

import page from '../index.html?raw'
import css from './index.css?raw'

type Theme = 'light' | 'dark'
type Rgb = [number, number, number]

const sources = import.meta.glob<string>(
  ['./**/*.{ts,tsx,css}', '!./**/*.test.*', '!./api/schema.d.ts'],
  { query: '?raw', import: 'default', eager: true },
)

/** A colour as written, for one theme. */
function valueOf(name: string, theme: Theme): string {
  const value = new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim()
  if (!value) throw new Error(`No colour found for --${name}`)
  const pair = /^light-dark\(\s*(.+?),\s*(.+?)\s*\)$/s.exec(value)
  const own = pair?.[theme === 'light' ? 1 : 2] ?? value
  const alias = /^var\(--(.+)\)$/.exec(own)?.[1]
  return alias ? valueOf(alias, theme) : own
}

/** The colours on top of each other, the bottom one first. */
function mix(names: readonly string[], theme: Theme): Rgb {
  return names.reduce<Rgb>(
    (below, name) => {
      const value = valueOf(name, theme)
      const hex = /^#(\w\w)(\w\w)(\w\w)$/.exec(value)
      const tint = /^rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)$/.exec(value)
      if (!hex && !tint) throw new Error(`Can't read --${name}: ${value}`)
      const parts = hex
        ? hex.slice(1).map((part) => parseInt(part, 16))
        : tint!.slice(1, 4).map(Number)
      const alpha = tint ? Number(tint[4]) / 100 : 1
      return below.map(
        (channel, i) => parts[i]! * alpha + channel * (1 - alpha),
      ) as Rgb
    },
    [0, 0, 0],
  )
}

// Relative luminance and contrast, as WCAG 2 defines them.
function luminance(color: Rgb): number {
  const [r = 0, g = 0, b = 0] = color.map((part) => {
    const channel = part / 255
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: Rgb, b: Rgb): number {
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => x - y,
  )
  return (light + 0.05) / (dark + 0.05)
}

const meanings = ['you', 'other', 'waiting', 'problem', 'settled']

describe.each<Theme>(['light', 'dark'])('%s theme', (theme) => {
  // Always on the page, which shows through whatever is see-through.
  const against = (front: string, ...behind: string[]) =>
    contrast(
      mix(['background', ...behind, front], theme),
      mix(['background', ...behind], theme),
    )

  it.each(meanings)('text is readable on the %s block', (meaning) => {
    for (const behind of [[meaning], [meaning, `${meaning}-shape`]]) {
      // Its own text, and the buttons in it.
      expect(against(`${meaning}-text`, ...behind)).toBeGreaterThanOrEqual(4.5)
      expect(against('ink', ...behind)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each([
    ['ink', 'background'],
    ['ink', 'muted'],
    ['ink', 'settled'],
    ['muted-foreground', 'background'],
    ['muted-foreground', 'muted'],
    ['muted-foreground', 'settled'],
    ['background', 'ink'],
    ['destructive', 'background'],
    ['destructive', 'muted'],
    ['problem-text', 'background'],
    ['problem-text', 'muted'],
    ['disabled-foreground', 'disabled'],
  ])('%s is readable on %s', (text, behind) => {
    expect(against(text, behind)).toBeGreaterThanOrEqual(4.5)
  })

  // Shapes, lines and outlines need 3:1 rather than the 4.5:1 of text.
  it.each([
    ['on-icon', 'you-icon'],
    ['on-icon', 'other-icon'],
    ['on-icon', 'waiting-icon'],
    ['on-icon', 'problem-icon'],
    ['ink', 'settled-icon'],
    ['problem-icon', 'background'],
    ['input', 'background'],
    ['input', 'muted'],
    ['ring', 'background'],
    ['ring', 'settled'],
    ['placeholder', 'background'],
  ])('%s shows on %s', (line, behind) => {
    expect(against(line, behind)).toBeGreaterThanOrEqual(3)
  })
})

it('has no colour left from the earlier palette', () => {
  const old =
    /#(5b32e6|6a45f0|4a24c9|7551f4|3a189f|5731db|4a22cf|5630dc|3cc4a5|2dc2a1|30af92|ff9a3d|f5903a|f98422|df7b27|ffe14d|f5d645|f6ce2b|ddbb33|e4defb|372b62|1d1238|f4f1ff|130c26|f1eefb|241a3e|5a4f78|b9aeda|e9e6f2|2a2146|cfc8e3|43366b|8f83b5)\b/i
  const found = Object.entries(sources).filter(([, text]) => old.test(text))
  expect(found.map(([file]) => file)).toEqual([])
  expect(Object.keys(sources).length).toBeGreaterThan(50)
})

it('uses only the weights that have a job', () => {
  const others = /\bfont-(thin|extralight|light|semibold|extrabold)\b/
  const found = Object.entries(sources).filter(([, text]) => others.test(text))
  expect(found.map(([file]) => file)).toEqual([])
})

it('shows the same colours before the app arrives, so nothing flashes', () => {
  const pairs = (text: string) =>
    Array.from(text.match(/light-dark\([^()]+\)/g) ?? [], String)
  const own = pairs(css)
  const early = pairs(page)
  expect(early.length).toBeGreaterThan(5)
  expect(early.filter((pair) => !own.includes(pair))).toEqual([])
})

it('keeps the dark behind an opened photo darker than the page', () => {
  const darkness = (name: string) => luminance(mix([name], 'dark'))
  expect(darkness('behind-photo')).toBeLessThan(darkness('background'))
})
