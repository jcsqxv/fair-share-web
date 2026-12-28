import { describe, expect, it } from 'vitest'

import { groupDigits } from './money'
import { applyEdit, toShownCursor, toTextCursor } from './typedAmount'

/** "1,2|34" is a cursor, and "1,[23]4" a selection. */
function read(marked: string) {
  const shown = marked.replace(/[[\]|]/g, '')
  const start = marked.search(/[[|]/)
  const end = marked.includes('[') ? marked.indexOf(']') - 1 : start
  return { shown, start, end }
}

/** Edits a field as a browser does, and gives back what it then shows. */
function edit(
  text: string,
  marked: string,
  action: 'Backspace' | 'Delete' | { insert: string },
  knowsSelection = true,
) {
  const { shown, start, end } = read(marked)
  expect(shown).toBe(groupDigits(text))
  const isCollapsed = start === end
  const from = action === 'Backspace' && isCollapsed ? start - 1 : start
  const to = action === 'Delete' && isCollapsed ? end + 1 : end
  const added = typeof action === 'object' ? action.insert : ''
  const next = applyEdit(text, {
    shown: shown.slice(0, from) + added + shown.slice(to),
    cursor: from + added.length,
    selected: knowsSelection ? { start, end } : undefined,
    isForward: action === 'Delete',
  })
  const at = toShownCursor(next)
  const after = groupDigits(next.text)
  return [next.text, `${after.slice(0, at)}|${after.slice(at)}`]
}

const insert = (added: string) => ({ insert: added })

const typing = [
  ['', '|', insert('1'), '1', '1|'],
  ['123', '123|', insert('4'), '1234', '1,234|'],
  ['1234', '1,234|', insert('.'), '1234.', '1,234.|'],
  ['1234.5', '1,234.5|', insert('6'), '1234.56', '1,234.56|'],
  ['1234', '1,2|34', insert('9'), '12934', '12,9|34'],
  ['1234', '|1,234', insert('9'), '91234', '9|1,234'],
  ['1234', '1,|234', insert('9'), '19234', '19|,234'],
  ['1111', '1,1|11', insert('1'), '11111', '11,1|11'],
  ['', '|', insert('1234567.89'), '1234567.89', '1,234,567.89|'],
  ['1234', '1,2|34', insert('567'), '1256734', '1,256,7|34'],
  // Deleting
  ['1234', '1,234|', 'Backspace', '123', '123|'],
  ['1234567', '1,234,|567', 'Backspace', '123567', '123|,567'],
  ['1234567', '1,234|,567', 'Backspace', '123567', '123|,567'],
  ['1234567', '1,234|,567', 'Delete', '123467', '123,4|67'],
  ['1234567', '1,234,|567', 'Delete', '123467', '123,4|67'],
  ['1234', '1,|234', 'Backspace', '234', '|234'],
  ['1111111', '1,111|,111', 'Backspace', '111111', '111|,111'],
  // Commas of the person's own
  ['1234', '1,234|', insert(','), '1234,', '1234,|'],
  ['12', '12|', insert(','), '12,', '12,|'],
  ['1234,', '1234,|', insert('5'), '1234,5', '1234,5|'],
  ['1234,', '1234,|', 'Backspace', '1234', '1,234|'],
  ['1,234', '1,|234', 'Backspace', '1234', '1|,234'],
  ['12,50', '12,50|', insert('0'), '12,500', '12,500|'],
  ['', '|', insert('12,50'), '12,50', '12,50|'],
  ['', '|', insert('1,234.50'), '1,234.50', '1,234.50|'],
  ['1234567', '1,234|,567', insert(','), '1234,567', '1234,|567'],
] as const

describe.each([
  ['knowing the selection', true],
  ['comparing alone', false],
])('%s', (_, knowsSelection) => {
  it.each(typing)(
    'turns %j, shown as %j, with %j into %j',
    (text, marked, action, ...expected) => {
      expect(edit(text, marked, action, knowsSelection)).toEqual(expected)
    },
  )
})

describe('replacing a selection', () => {
  it.each([
    ['1234567', '1,[234,5]67', insert('9'), '1967', '1,9|67'],
    ['1234567', '1,[234,5]67', 'Backspace', '167', '1|67'],
    ['1234567', '[1,234,567]', insert('5'), '5', '5|'],
    ['1234567', '[1,234,567]', 'Delete', '', '|'],
    // Whose commas they are matters with three decimals.
    ['1234', '[1,234]', insert('1,235'), '1,235', '1,235|'],
    ['1234', '[1,234]', insert('1,234'), '1,234', '1,234|'],
    ['1234', '[1,234]', insert('1234'), '1234', '1,234|'],
    ['1234567', '1[,]234,567', 'Backspace', '1234567', '1|,234,567'],
    ['1234567', '1[,]234,567', insert('0'), '10234567', '10|,234,567'],
  ] as const)(
    'turns %j, shown as %j, with %j into %j',
    (text, marked, action, ...expected) => {
      expect(edit(text, marked, action)).toEqual(expected)
    },
  )
})

it('finds every place in the text again', () => {
  for (const text of ['1', '1234', '1234567.89', '12,50', ' 1234']) {
    for (let cursor = 0; cursor <= text.length; cursor++) {
      const shown = toShownCursor({ text, cursor })
      expect(toTextCursor(text, shown)).toBe(cursor)
    }
  }
})
