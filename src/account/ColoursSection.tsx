import { ShapeArt } from '@/components/ShapeArt'
import { shapes } from './shapes'

const colours = [
  {
    block: 'block-you',
    icon: 'bg-you-icon text-on-icon',
    shape: 'quarter',
    name: 'You',
    meaning: 'What you’re owed, and your share',
  },
  {
    block: 'block-other',
    icon: 'bg-other-icon text-on-icon',
    shape: 'circle',
    name: 'Someone else',
    meaning: 'What you owe them, and their share',
  },
  {
    block: 'block-waiting',
    icon: 'bg-waiting-icon text-on-icon',
    shape: 'domes',
    name: 'Waiting',
    meaning: 'Someone needs to answer',
  },
  {
    block: 'block-problem',
    icon: 'bg-problem-icon text-on-icon',
    shape: 'diamond',
    name: 'Something’s wrong',
    meaning: 'A mistake to fix, or a payment that didn’t arrive',
  },
  {
    block: 'bg-settled',
    icon: 'bg-settled-icon text-ink',
    shape: 'ring',
    name: 'Settled',
    meaning: 'Nothing left to pay',
  },
]

export function ColoursSection() {
  return (
    <>
      <p className="mb-3">The shape says who. The colour says what it means.</p>
      <ul className="grid gap-1">
        {colours.map(({ block, icon, shape, name, meaning }) => (
          <li
            key={name}
            className={`flex items-center gap-4 px-5 py-3.5 ${block}`}
          >
            <span
              aria-hidden="true"
              className={`flex size-11 shrink-0 items-center justify-center ${icon}`}
            >
              <ShapeArt
                shape={shapes.find((one) => one.name === shape)!}
                className="size-7 fill-current"
              />
            </span>
            <span className="min-w-0 wrap-anywhere">
              <span className="block text-lg leading-tight font-medium">
                {name}
              </span>
              <span className="block leading-snug">{meaning}</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}
