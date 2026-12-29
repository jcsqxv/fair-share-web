import type { ReactNode } from 'react'

import { shapeNamed } from '@/account/shapes'
import { useStandsAlone } from './alone'
import { ShapeArt } from './ShapeArt'

type PlainPageProps = {
  title: string
  message: ReactNode
  /** Reads the title and message out as soon as they appear. */
  isAlert?: boolean
  /**
   * The blocks beside the text: in colour where nothing is broken, grey and red
   * where something is, and none inside a page that has more on it.
   */
  shapes?: 'colour' | 'broken' | 'none'
  /** The way on. */
  children: ReactNode
}

/** A page that only says something, such as why there is nothing to show. */
export function PlainPage({
  title,
  message,
  isAlert = false,
  shapes = 'colour',
  children,
}: PlainPageProps) {
  useStandsAlone(shapes !== 'none')
  const text = (
    <>
      <div role={isAlert ? 'alert' : undefined}>
        <h1 className="text-[clamp(min(2rem,12vw),5vw,3rem)] leading-[1.1] wrap-anywhere">
          {title}
        </h1>
        <p
          className={`mt-3.5 mb-6.5 text-lg ${shapes === 'none' ? '' : 'max-w-[48ch] text-pretty'}`}
        >
          {message}
        </p>
      </div>
      {children}
    </>
  )
  if (shapes === 'none') {
    return (
      <div className="max-w-180 px-5 pt-[clamp(2.25rem,7vw,5rem)] pb-12 md:px-10">
        {text}
      </div>
    )
  }
  // The two halves of the sign-in pages, which are Keycloak's.
  return (
    <div className="grid flex-1 max-[54rem]:grid-rows-[auto_1fr] min-[54rem]:grid-cols-[minmax(0,6fr)_5fr]">
      <Blocks isBroken={shapes === 'broken'} />
      <div className="w-full max-w-160 min-w-0 px-5 pt-7.5 pb-9 min-[54rem]:self-center min-[54rem]:px-[clamp(--spacing(5),6vw,--spacing(22.5))] min-[54rem]:py-10">
        {text}
      </div>
    </div>
  )
}

const colours = {
  you: 'bg-you fill-you-shape',
  other: 'bg-other fill-other-shape',
  waiting: 'bg-waiting fill-waiting-shape',
  problem: 'bg-problem fill-problem-shape',
  settled: 'bg-settled fill-settled-shape',
}

const blocks = [
  { shape: 'quarter', colour: 'you', broken: 'settled' },
  { shape: 'circle', colour: 'other', broken: 'problem' },
  { shape: 'domes', colour: 'waiting', broken: 'settled' },
  { shape: 'arch', colour: 'settled', broken: 'settled' },
] as const

/** Decoration. It comes with the app, so that a crash page has it too. */
function Blocks({ isBroken }: { isBroken: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="grid h-24 grid-cols-4 gap-1 min-[54rem]:order-1 min-[54rem]:h-auto min-[54rem]:grid-cols-2 min-[54rem]:pl-1"
    >
      {blocks.map(({ shape, colour, broken }) => (
        <div
          key={shape}
          className={`relative overflow-hidden ${colours[isBroken ? broken : colour]}`}
        >
          <ShapeArt
            shape={shapeNamed(shape)}
            className="absolute right-0 bottom-0 aspect-square h-[86%]"
          />
        </div>
      ))}
    </div>
  )
}
