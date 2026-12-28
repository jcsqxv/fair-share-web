import { useRef, useState } from 'react'
import { cn } from 'cn'
import { Link } from 'react-router'

import { tip, TipButton } from './Hint'
import { useOffersTour } from './useNeedsTour'
import { useSeen } from './useSeen'

/** Offers the tour to someone who came straight into a group. */
export function TourLine({ groupId }: { groupId: string }) {
  const { see } = useSeen()
  const offers = useOffersTour(groupId)
  // Not later, when it would push the page down.
  const [isInTime] = useState(offers)
  const box = useRef<HTMLDivElement>(null)
  if (!offers || !isInTime) return null
  return (
    <div ref={box} className="-mt-2 px-5 pb-4.5 md:-mt-4.5 md:px-10">
      <div className={cn(tip, 'max-md:flex-wrap')}>
        <span className="min-w-0 flex-1 text-pretty max-md:basis-full">
          New here? See how FairShare works in four steps.
        </span>
        <TipButton asChild>
          <Link to="/tour">Show me</Link>
        </TipButton>
        <TipButton
          onClick={() => {
            box.current?.closest('main')?.focus({ preventScroll: true })
            see('tour')
          }}
        >
          Not now
        </TipButton>
      </div>
    </div>
  )
}
