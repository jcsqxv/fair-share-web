import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { useLeave } from '@/app/useLeave'
import { Button } from '@/components/ui/button'
import { useGroups } from '@/groups/useGroups'
import { Picture } from './Picture'
import { useSeeing } from './useSeen'

const steps = [
  {
    title: 'One group for each thing you share',
    text: 'A flat, a trip, a Friday lunch. Make a group and invite people with a link. Each group keeps its own currency and its own balances.',
  },
  {
    title: 'Add what someone paid',
    text: 'Say what it was, who paid and who shares it. Split it equally or type exact amounts, in any currency. Rent can repeat by itself.',
  },
  {
    title: 'See who owes whom',
    text: 'FairShare adds it all up and finds the fewest payments, so everyone ends up square. Open any amount to see how it was worked out.',
  },
  {
    title: 'Pay back, with proof',
    text: 'You pay the usual way, such as mobile money or a bank. FairShare never moves money. Add the reference or a photo. It counts once the other person says it arrived.',
  },
]

const pathOf = (step: number) => (step === 1 ? '/tour' : `/tour/${step}`)

/** Says that the browser's Back leads to the step before, even after a reload. */
const FROM_STEP = { isFromStep: true }

/** How FairShare works, a page for each step. */
export function TourPage() {
  const { step = '1' } = useParams()
  const at = Number(step)
  const shown = steps[at - 1]
  // Opening it is enough, so that going back Home doesn't open it again.
  useSeeing('tour')
  usePageTitle(
    shown ? `${shown.title}, ${at} of ${steps.length}` : 'How FairShare works',
  )
  if (!shown) return <Navigate to="/tour" replace />
  const count = `${at} of ${steps.length}`
  return (
    <div className="grid flex-1 max-md:grid-rows-[minmax(18.75rem,auto)_1fr] md:grid-cols-2">
      <div className="flex max-w-160 flex-col px-5 pt-6.5 pb-7 max-md:order-2 md:px-10 md:pt-14 md:pb-10">
        <p
          aria-hidden="true"
          className="mb-2.5 text-muted-foreground md:mb-5 md:text-[1.0625rem]"
        >
          {count}
        </p>
        <h1
          tabIndex={-1}
          data-takes-focus
          className="text-[2.125rem] leading-[1.1] outline-none md:text-[clamp(2.5rem,4.7vw,3.75rem)] md:leading-[1.04]"
        >
          <span className="sr-only">{count}: </span>
          {shown.title}
        </h1>
        <p className="mt-3 max-w-[30em] text-[1.0625rem] leading-normal text-pretty md:mt-5.5 md:text-[1.1875rem]">
          {shown.text}
        </p>
        <div className="mt-auto flex flex-wrap gap-2.5 pt-6 md:pt-10">
          {at > 1 && <BackButton to={pathOf(at - 1)} />}
          {at < steps.length ? (
            <Button asChild size="lg" className={main}>
              <Link to={pathOf(at + 1)} state={FROM_STEP}>
                Next
              </Link>
            </Button>
          ) : (
            <LastButton />
          )}
        </div>
      </div>
      <div aria-hidden="true" className="grid md:pl-1">
        <Picture step={at} />
      </div>
    </div>
  )
}

const main = 'max-md:flex-[2_0_auto]'

function BackButton({ to }: { to: string }) {
  const navigate = useNavigate()
  const state: unknown = useLocation().state
  const isFromStep =
    typeof state === 'object' && state !== null && 'isFromStep' in state
  return (
    <Button
      size="lg"
      variant="outline"
      className="max-md:flex-1"
      onClick={() =>
        void (isFromStep ? navigate(-1) : navigate(to, { replace: true }))
      }
    >
      Back
    </Button>
  )
}

function LastButton() {
  const groups = useGroups()
  const leave = useLeave()
  // Its place stays empty until it's known which one it is.
  if (groups.isPending) return null
  return (
    <Button asChild size="lg" className={main}>
      {groups.data?.length === 0 ? (
        <Link to="/groups/new">Make your first group</Link>
      ) : (
        <Link to="/" replace onClick={leave}>
          Done
        </Link>
      )}
    </Button>
  )
}
