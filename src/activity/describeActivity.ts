import type { components } from '@/api/schema'
import { nameDate } from '@/app/dates'
import { formatMoney } from '@/money/money'

type Entry = components['schemas']['AuditLogDTO']

type Context = {
  you: string
  /** The group's. */
  currency: string
  /** A short name or "you", or else the name given with it. */
  nameOf: (userId: string, fullName: string) => string
}

type Description = {
  title: string
  /** What there is to know besides, such as what it was before. */
  details: string[]
}

const durations: Record<string, string> = {
  SIX_HOURS: '6 hours',
  ONE_DAY: '1 day',
  SEVEN_DAYS: '7 days',
  THIRTY_DAYS: '30 days',
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * A sentence for something that happened in a group. The API doesn't promise
 * what `before` and `after` hold, so each part is left out when it's missing.
 */
export function describeActivity(
  { action, actor, resourceId, before, after }: Entry,
  { you, currency, nameOf }: Context,
): Description {
  const was = read(before)
  const is = read(after)
  const isYou = actor.id === you
  const who = capital(nameOf(actor.id, actor.displayName))
  const their = isYou ? 'your' : 'their'
  const personOf = (id: string | undefined) =>
    id ? nameOf(id, 'someone') : 'someone'
  const say = (title: string, ...details: (string | false | undefined)[]) => ({
    title,
    details: details.filter((detail) => typeof detail === 'string'),
  })
  const money = (from: Part, amount = 'amount') => {
    const minorUnits = from.number(amount)
    return minorUnits === undefined
      ? undefined
      : formatMoney(minorUnits, from.text('currency') ?? currency)
  }
  // The daily job did it. The API names whoever set the expense up.
  const isByItself = is.text('source') === 'RECURRING_EXPENSE_JOB'

  switch (action) {
    case 'EXPENSE_CREATED': {
      const title = is.text('title') ?? 'an expense'
      return is.text('recurringExpenseId')
        ? say(`${capital(title)} was added`, money(is), 'It repeats')
        : say(`${who} added ${title}`, money(is))
    }
    case 'EXPENSE_UPDATED':
      if (is.has('photoId')) return say(`${who} added a photo to an expense`)
      if (was.has('photoId'))
        return say(`${who} removed a photo from an expense`)
      return say(
        `${who} changed ${is.text('title') ?? 'an expense'}`,
        ...expenseChanges(was, is, currency),
      )
    case 'EXPENSE_DELETED':
      return say(
        `${who} deleted ${was.text('title') ?? 'an expense'}`,
        money(was),
      )
    case 'EXPENSE_RESTORED':
      return say(
        `${who} put ${is.text('title') ?? 'an expense'} back`,
        money(is),
      )

    case 'EXPENSE_OBJECTED': {
      const onHold = money(is, 'onHold')
      return say(
        `${who} said ${is.text('title') ?? 'an expense'} isn’t right`,
        quote(is.text('reason')),
        onHold && `${onHold} is on hold`,
      )
    }
    case 'EXPENSE_OBJECTION_ANSWERED':
      return say(
        `${who} answered ${personOf(is.text('personId'))} about ${is.text('title') ?? 'an expense'}`,
        quote(is.text('answer')),
      )
    case 'EXPENSE_OBJECTION_INSISTED':
      return say(
        `${who} said ${is.text('title') ?? 'an expense'} still isn’t right`,
      )
    case 'EXPENSE_OBJECTION_ACCEPTED':
      return say(
        `${who} said ${is.text('title') ?? 'an expense'} is right after all`,
      )
    case 'EXPENSE_OBJECTION_ENDED': {
      const objector = is.text('personId')
      return say(
        `${objector === you ? 'Your' : `${capital(personOf(objector))}’s`} objection to ${is.text('title') ?? 'an expense'} ended`,
        `${who} changed the expense`,
      )
    }

    case 'RECURRING_EXPENSE_CREATED':
      return say(
        `${who} set up ${is.text('title') ?? 'an expense'} to repeat`,
        money(is),
      )
    case 'RECURRING_EXPENSE_UPDATED':
      return say(
        `${who} changed ${is.text('title') ?? 'an expense'}, which repeats`,
        ...recurringChanges(was, is),
      )
    case 'RECURRING_EXPENSE_PAUSED': {
      if (!isByItself)
        return say(`${who} paused ${is.text('title') ?? 'a recurring expense'}`)
      const left = is.list('pausedMemberIds').map((id) => personOf(String(id)))
      return say(
        'A recurring expense was paused',
        left.length > 0 && `${capital(left.join(', '))} left the group`,
        is.text('pausedReason'),
      )
    }
    case 'RECURRING_EXPENSE_RESUMED':
      return say(
        `${who} started ${is.text('title') ?? 'a recurring expense'} again`,
      )
    case 'RECURRING_EXPENSE_ENDED':
      return isByItself
        ? say('A recurring expense came to its end')
        : say(`${who} stopped ${is.text('title') ?? 'a recurring expense'}`)

    case 'SETTLEMENT_INITIATED':
      return say(
        `${who} ${isYou ? 'paid' : 'said they paid'} ${[personOf(is.text('recipientId')), money(is)].filter(Boolean).join(' ')}`,
      )
    // The API doesn't say how much these were, or between whom.
    case 'SETTLEMENT_PROOF_SENT':
      return say(`${who} sent new proof of a payment`)
    case 'SETTLEMENT_CONFIRMED':
      return say(`${who} confirmed a payment`)
    case 'SETTLEMENT_DISPUTED':
      return say(
        `${who} said a payment didn’t arrive`,
        is.text('disputeReason'),
      )
    case 'SETTLEMENT_CANCELLED':
      return say(`${who} cancelled a payment`)

    case 'MEMBER_JOINED': {
      const joined = is.text('userId')
      return !joined || joined === actor.id
        ? say(`${who} joined`)
        : say(`${capital(personOf(joined))} joined`, `${who} let them in`)
    }
    case 'MEMBER_LEFT':
      return say(
        `${who} left`,
        is.text('reason') === 'ACCOUNT_DELETED' && 'They deleted their account',
      )
    case 'MEMBER_REMOVED':
      return say(`${who} removed ${personOf(resourceId)}`)
    case 'MEMBER_ROLE_CHANGED':
      return is.text('role') === 'ADMIN'
        ? say(`${who} made ${personOf(resourceId)} an admin`)
        : say(
            `${capital(personOf(resourceId))} ${resourceId === you ? 'are' : 'is'} no longer an admin`,
            `${who} changed that`,
          )

    case 'GROUP_CREATED':
      return say(`${who} created the group`)
    case 'GROUP_UPDATED': {
      const [oldName, name] = [was.text('name'), is.text('name')]
      const approval = is.get('joinApprovalRequired')
      return say(
        `${who} changed the group`,
        name !== oldName && `Now called ${name}, was ${oldName}`,
        differs(was, is, 'description') &&
          (is.text('description') ? 'New description' : 'No description now'),
        differs(was, is, 'joinApprovalRequired') &&
          (approval
            ? 'People need approval to join'
            : 'People can join without approval'),
      )
    }
    case 'GROUP_ARCHIVED':
      return say(`${who} archived the group`)
    case 'GROUP_REACTIVATED':
      return say(`${who} opened the group again`)

    case 'INVITE_CREATED': {
      const duration = durations[is.text('duration') ?? '']
      return say(
        `${who} made an invite link`,
        duration && `It works for ${duration}`,
      )
    }
    case 'INVITE_DEACTIVATED':
      return say(`${who} turned off an invite link`)
    case 'INVITE_DELETED':
      return say(`${who} deleted an invite link`)

    case 'JOIN_REQUESTED':
      return say(`${who} asked to join`)
    case 'JOIN_REQUEST_APPROVED':
      return say(`${who} let ${personOf(is.text('userId'))} in`)
    case 'JOIN_REQUEST_REJECTED':
      return say(
        `${who} declined ${personOf(is.text('userId'))}’s request to join`,
      )
    case 'JOIN_REQUEST_CANCELLED':
      return say(`${who} withdrew ${their} request to join`)

    case 'ACCOUNT_DELETED':
      return say(`${who} deleted ${their} account`)
    default:
      // One the API added since.
      return say(`${who}: ${String(action).toLowerCase().replaceAll('_', ' ')}`)
  }
}

const quote = (words: string | undefined) => words && `“${words}”`

type Part = ReturnType<typeof read>

/** Reads one side of a change, which can hold anything. */
function read(state: Entry['before']) {
  const get = (name: string): unknown => state?.[name] ?? undefined
  return {
    get,
    has: (name: string) => get(name) !== undefined,
    text: (name: string) => {
      const value = get(name)
      return typeof value === 'string' && value ? value : undefined
    },
    number: (name: string) => {
      const value = get(name)
      return typeof value === 'number' ? value : undefined
    },
    list: (name: string) => {
      const value = get(name)
      return Array.isArray(value) ? (value as unknown[]) : []
    },
  }
}

const differs = (was: Part, is: Part, ...names: string[]) =>
  names.some(
    (name) => JSON.stringify(was.get(name)) !== JSON.stringify(is.get(name)),
  )

/** Who is in it, whatever their amounts. */
const people = (from: Part, name: string) =>
  from
    .list(name)
    .map((one) => (one as { userId?: string } | null)?.userId)
    .toSorted()
    .join()

/** Whether a side changed by itself, and not only because the amount did. */
const isNew = (was: Part, is: Part, name: string, isAmountNew: boolean) =>
  isAmountNew ? people(was, name) !== people(is, name) : differs(was, is, name)

const renamed = (was: Part, is: Part) => {
  const old = was.text('title')
  return old !== undefined && old !== is.text('title')
    ? `It was called ${old}`
    : undefined
}

const amounts = (now: string | undefined, old: string | undefined) =>
  now && old && now !== old ? `${now}, was ${old}` : undefined

function expenseChanges(was: Part, is: Part, currency: string) {
  const inOwn = (from: Part) => {
    const amount = from.number('originalAmount')
    return amount === undefined
      ? undefined
      : formatMoney(amount, from.text('originalCurrency') ?? currency)
  }
  const inGroup = (from: Part) => {
    const amount = from.number('groupAmount')
    return amount === undefined ? undefined : formatMoney(amount, currency)
  }
  const [date, oldDate] = [is.text('expenseDate'), was.text('expenseDate')]
  const isAmountNew = differs(was, is, 'originalAmount', 'groupAmount')
  return [
    renamed(was, is),
    // With another rate, only the amount for the group changes.
    amounts(inOwn(is), inOwn(was)) ?? amounts(inGroup(is), inGroup(was)),
    date && oldDate && date !== oldDate
      ? `Dated ${nameDate(date)}, was ${nameDate(oldDate)}`
      : undefined,
    isNew(was, is, 'payers', isAmountNew) ? 'New payers' : undefined,
    differs(was, is, 'splitType') || isNew(was, is, 'splits', isAmountNew)
      ? 'New split'
      : undefined,
  ]
}

function recurringChanges(was: Part, is: Part) {
  const money = (from: Part) => {
    const [amount, currency] = [from.number('amount'), from.text('currency')]
    return amount === undefined || !currency
      ? undefined
      : formatMoney(amount, currency)
  }
  const isAmountNew = differs(was, is, 'amount', 'currency')
  return [
    renamed(was, is),
    amounts(money(is), money(was)),
    differs(was, is, 'frequency', 'dayOfMonth', 'startDate', 'endDate')
      ? 'New dates'
      : undefined,
    isNew(was, is, 'payers', isAmountNew) ? 'New payers' : undefined,
    isNew(was, is, 'splits', isAmountNew) ? 'New split' : undefined,
  ]
}
