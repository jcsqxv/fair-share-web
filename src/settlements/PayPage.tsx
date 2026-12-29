import { useRef } from 'react'
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'

import { useTell } from '@/app/messages'
import { usePageTitle } from '@/app/usePageTitle'
import { usePeople } from '@/balances/usePeople'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'
import { useGroup } from '@/groups/useGroup'
import { formatMoney } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import { ChoosePayee } from './ChoosePayee'
import { NothingToPay } from './NothingToPay'
import { PayForm, type TypedPayment } from './PayForm'
import { payTitle } from './payTitleText'
import { SendTo } from './SendTo'
import { usePay } from './usePay'
import { usePayee } from './usePayee'

/** Records a payment to one member. */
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
  const { typed } = (useLocation().state ?? {}) as { typed?: TypedPayment }
  const title = payTitle(to?.name)
  usePageTitle(title)

  // One for as long as the form is open, even if it changes between tries. A
  // try without an answer may have been recorded, and then the API says so
  // instead of recording a second one.
  const key = useRef('')
  const tell = useTell()
  useHidden()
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
    // Another one would close it, so that comes first.
    if (toOpen && open.status === 'DISPUTED') {
      return (
        <NothingToPay
          title={title}
          link={{ to: toOpen, label: 'See the payment' }}
          isAnswer={pay.isError}
        >
          {to.name} says your payment of{' '}
          {heard(formatMoney(open.amount, currency))} didn’t arrive. Send new
          proof of it, or cancel it to record another one.
        </NothingToPay>
      )
    }
    if (toOpen) {
      return (
        <NothingToPay
          title={title}
          link={{ to: toOpen, label: 'See the payment' }}
          isAnswer={pay.isError}
        >
          Your payment of {heard(formatMoney(open.amount, currency))} to{' '}
          {to.name} is waiting for them to confirm it. You can record another
          one after that.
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
        typed={typed}
        isSaving={pay.isPending || pay.isSuccess}
        error={pay.error}
        recorded={toBalances}
        sendTo={<SendTo groupId={groupId} userId={to.userId} name={to.name} />}
        saved={saved}
        onSave={(body, photo) => {
          key.current ||= crypto.randomUUID()
          pay.mutate({ body, photo, idempotencyKey: key.current })
        }}
      />
    </>
  )
}
