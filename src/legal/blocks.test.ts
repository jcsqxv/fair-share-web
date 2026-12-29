import { describe, expect, it } from 'vitest'

import { readText } from './blocks'
import privacy from './privacy.txt?raw'
import terms from './terms.txt?raw'

describe('readText', () => {
  it('reads every kind of block', () => {
    const text = `## Title

### What it is, and isn’t

One **bold** word. This version is from 2 May 2027.

- One
- Two

| What | Why  |
| ---- | ---- |
| A, b | Long |
`
    expect(readText(text)).toEqual({
      title: 'Title',
      version: '2 May 2027',
      blocks: [
        {
          kind: 'heading',
          text: 'What it is, and isn’t',
          id: 'what-it-is-and-isnt',
        },
        {
          kind: 'text',
          text: 'One **bold** word. This version is from 2 May 2027.',
        },
        { kind: 'list', items: ['One', 'Two'] },
        { kind: 'table', head: ['What', 'Why'], rows: [['A, b', 'Long']] },
      ],
    })
  })

  it('refuses a text without a date', () => {
    expect(() => readText('## Title\n\nWords')).toThrow('date')
  })

  it.each([
    ['the privacy policy', privacy],
    ['the terms', terms],
  ])('gives every heading of %s an address of its own', (_, text) => {
    const ids = readText(text).blocks.flatMap((block) =>
      block.kind === 'heading' ? [block.id] : [],
    )
    expect(ids.length).toBeGreaterThan(5)
    expect(new Set(ids).size).toBe(ids.length)
    // Linked from the page about deleting the account, and the one after it.
    if (text === privacy)
      expect(ids).toEqual(
        expect.arrayContaining(['deleting-your-account', 'who-is-responsible']),
      )
  })
})
