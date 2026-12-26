import { describe, expect, it } from 'vitest'

import css from './index.css?raw'

type Theme = 'light' | 'dark'

function color(name: string, theme: Theme): string {
  const value = new RegExp(`--${name}: ([^;]+);`).exec(css)?.[1] ?? ''
  const alias = /^var\(--(.+)\)$/.exec(value)?.[1]
  if (alias) return color(alias, theme)
  const pair = /^light-dark\((#\w{6}), (#\w{6})\)$/.exec(value)
  const found = pair?.[theme === 'light' ? 1 : 2]
  if (!found) throw new Error(`No colour found for --${name}`)
  return found
}

// Relative luminance and contrast, as WCAG 2 defines them.
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => x - y,
  )
  return (light + 0.05) / (dark + 0.05)
}

describe.each<Theme>(['light', 'dark'])('%s theme', (theme) => {
  it.each([
    ['foreground', 'background'],
    ['foreground', 'card'],
    ['foreground', 'muted'],
    ['foreground', 'owed-soft'],
    ['foreground', 'owe-soft'],
    ['foreground', 'destructive-soft'],
    ['muted-foreground', 'background'],
    ['muted-foreground', 'card'],
    ['muted-foreground', 'muted'],
    ['primary-foreground', 'primary'],
    ['owed', 'background'],
    ['owed', 'card'],
    ['owed', 'owed-soft'],
    ['owe', 'background'],
    ['owe', 'card'],
    ['owe', 'owe-soft'],
    ['destructive', 'background'],
    ['destructive', 'card'],
    ['destructive', 'destructive-soft'],
  ])('%s is readable on %s', (text, behind) => {
    expect(
      contrast(color(text, theme), color(behind, theme)),
    ).toBeGreaterThanOrEqual(4.5)
  })

  // Control borders need 3:1 rather than the 4.5:1 of text.
  it.each(['background', 'card'])('field borders show on %s', (behind) => {
    expect(
      contrast(color('input', theme), color(behind, theme)),
    ).toBeGreaterThanOrEqual(3)
  })
})
