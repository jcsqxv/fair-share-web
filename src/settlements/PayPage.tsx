import { useRef, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { useTell } from '@/app/messages'
import { usePageTitle } from '@/app/usePageTitle'
import { usePeople } from '@/balances/usePeople'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { formatMoney } from '@/money/money'
import { ChoosePayee } from './ChoosePayee'
import { PayForm } from './PayForm'
import { payTitle } from './payTitleText'
import { usePay } from './usePay'
import { usePayee } from './usePayee'

/** Records a payment to one member, or sends new proof of one. */
export function PayPage() {
  const { id = '' } = useParams()
  const [search] = useSearchParams()
  const recipient = search.get('to') ?? ''
  // Another person is another payment, with a form and a key of its own.
  return <Pay key={`${id} ${recipient}`} groupId={id} recipient={recipient} />
}

function Pay({ groupId, recipient }: { groupId: string; recipient: string }) {
  const navigate = useNavigate()
  const { group, canChange } = useGroup(groupId)
  const { nameOf } = usePeople(groupId)
  const { you, shapes, balances, payments, to, open, everyone } = usePayee(
    groupId,
    recipient,
  )
  const again = open?.status === 'DISPUTED' ? open : undefined
  const title = payTitle(to?.name, again !== undefined)
  usePageTitle(title)

  // One for as long as the form is open, even if it changes between tries. A
  // try without an answer may have been recorded, and then the API says so
  // instead of recording a second one.
  const key = useRef('')
  const tell = useTell()
  const saved = useRef(false)
  const pay = usePay(groupId, (payment) => {
    saved.current = true
    const { id, displayName } = payment.recipient
    tell(`Sent to ${nameOf(id, displayName)}`)
    void navigate(`/groups/${groupId}/settlements/${payment.id}`, {
      replace: true,
    })
  })

  const failed = [balances, payments].find((query) => query.isLoadingError)
  if (failed?.error) {
    return (
      <ErrorState
        error={failed.error}
        what="the balances"
        onRetry={() => void failed.refetch()}
      />
    )
  }
  if (!group.data || !balances.data || !payments.data || !you) {
    return <Loading label="Loading the balances…" />
  }

  const { currency } = balances.data
  const toBalances = `/groups/${groupId}/balances`
  const toOpen = open && `/groups/${groupId}/settlements/${open.id}`
  const back = { to: toBalances, label: 'Back to Balances' }
  if (!canChange) {
    return (
      <NothingToPay title={title} link={back}>
        This group is archived, so nothing can be recorded in it.
      </NothingToPay>
    )
  }
  if (!to) {
    if (everyone.length > 0) {
      return (
        <ChoosePayee everyone={everyone} shapes={shapes} currency={currency} />
      )
    }
    return (
      <NothingToPay title={title} link={back}>
        There’s nobody to pay in this group right now.
      </NothingToPay>
    )
  }
  // Once it's recorded, that payment is the open one, just before leaving.
  if (!pay.isSuccess) {
    if (toOpen && open.status === 'PENDING') {
      return (
        <NothingToPay
          title={title}
          link={{ to: toOpen, label: 'See the payment' }}
          isAnswer={pay.isError}
        >
          Your payment of {formatMoney(open.amount, currency)} to {to.name} is
          waiting for an answer. You can record another one after that.
        </NothingToPay>
      )
    }
    if (to.most === 0) {
      return (
        <NothingToPay title={title} link={back} isAnswer={pay.isError}>
          You have nothing to pay {to.name} right now.
        </NothingToPay>
      )
    }
  }
  return (
    <>
      <h1 className="sr-only">{title}</h1>
      <PayForm
        to={to}
        currency={currency}
        shape={shapes.get(to.userId)}
        again={again}
        isSaving={pay.isPending || pay.isSuccess}
        error={pay.error}
        recorded={toBalances}
        saved={saved}
        onSave={(body, photo) => {
          key.current ||= crypto.randomUUID()
          pay.mutate({ body, photo, idempotencyKey: key.current })
        }}
      />
    </>
  )
}

type NothingToPayProps = {
  title: string
  link: { to: string; label: string }
  /** Took the form's place after trying to save it. */
  isAnswer?: boolean
  children: ReactNode
}

function NothingToPay({
  title,
  link,
  isAnswer = false,
  children,
}: NothingToPayProps) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <Notice
        role={isAnswer ? 'alert' : undefined}
        action={
          <Button asChild variant="outline">
            <Link to={link.to} replace>
              {link.label}
            </Link>
          </Button>
        }
      >
        {children}
      </Notice>
    </>
  )
}
