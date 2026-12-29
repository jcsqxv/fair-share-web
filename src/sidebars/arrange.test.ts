import { beforeEach, expect, it } from 'vitest'

import { arrange } from './arrange'
import { readChoices, saveChoices } from './choices'

beforeEach(() => localStorage.clear())

const at = (width: number, choices = {}, space = {}) =>
  arrange(
    { ...readChoices(), ...choices },
    {
      width,
      hasSidebars: true,
      isBeside: width > 1100,
      isInGroup: true,
      ...space,
    },
  )

it('starts with the groups open, and nothing on the right', () => {
  expect(at(1280)).toMatchObject({
    left: 'open',
    leftWidth: 270,
    right: 'hidden',
  })
  expect(at(1280, {}, { isInGroup: false }).right).toBe('none')
  expect(at(1280, {}, { hasSidebars: false })).toMatchObject({
    left: 'none',
    right: 'none',
  })
})

it('starts collapsed where there is no room beside the page', () => {
  expect(at(1100)).toMatchObject({ left: 'collapsed', canOpenLeft: false })
  expect(at(1100, { isRightOpen: true }).right).toBe('hidden')
  expect(at(1100, { isLeftHidden: true }).left).toBe('hidden')
})

it('collapses the groups when both don’t fit, and opens them again', () => {
  const both = { isRightOpen: true }
  expect(at(1349, both)).toMatchObject({ left: 'collapsed', right: 'open' })
  expect(at(1350, both)).toMatchObject({ left: 'open', right: 'open' })
})

it('always leaves the page 720 px', () => {
  for (let width = 1101; width < 2000; width += 7)
    for (const isLeftHidden of [true, false])
      for (const isRightOpen of [true, false])
        for (const [leftWidth, rightWidth] of [
          [220, 300],
          [270, 360],
          [400, 560],
        ] as const) {
          const now = at(width, {
            isLeftHidden,
            isRightOpen,
            leftWidth,
            rightWidth,
          })
          const left = {
            hidden: 0,
            none: 0,
            collapsed: 72,
            open: now.leftWidth,
          }
          const right = now.right === 'open' ? now.rightWidth : 0
          expect(width - left[now.left] - right).toBeGreaterThanOrEqual(720)
          expect(now.leftWidth).toBeGreaterThanOrEqual(220)
          expect(now.rightWidth).toBeGreaterThanOrEqual(300)
        }
})

it('falls back to normal for broken or missing choices', () => {
  const normal = readChoices()
  for (const saved of [
    'nonsense',
    'null',
    '[]',
    '7',
    '{"leftWidth":9999,"rightWidth":"wide","shows":"notifications","isLeftHidden":1}',
  ]) {
    localStorage.setItem('sidebars', saved)
    expect(readChoices()).toEqual(normal)
  }
  saveChoices({ leftWidth: 300 })
  saveChoices({ shows: 'balances' })
  expect(readChoices()).toEqual({
    ...normal,
    leftWidth: 300,
    shows: 'balances',
  })
})
