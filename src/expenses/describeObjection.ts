import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import { describeFailure } from '@/api/describeFailure'
import type { components } from '@/api/schema'
import { formatAmount, shownAmount } from '@/money/money'
import { firstName, type Person } from './draft'

type Schemas = components['schemas']
type Expense = Schemas['ExpenseDetailDTO']
export type Objection = Schemas['ExpenseObjectionDTO']
type User = Schemas['UserSummaryDTO']

export const names = new Intl.ListFormat('en-GB', { type: 'conjunction' })
const MOST_NAMES = 3

/** Those that keep something on hold. */
export const openOnes = ({ objections }: Pick<Expense, 'objections'>) =>
  objections.filter(({ endedAt }) => !endedAt)

const find = (people: readonly Person[], { id, displayName }: User): Person =>
  people.find(({ userId }) => userId === id) ?? {
    userId: id,
    name: displayName,
    short: firstName(displayName),
    isYou: false,
    left: true,
  }

const hasPaid = ({ payers }: Pick<Expense, 'payers'>, id: string) =>
  payers.some(({ userId }) => userId === id)

type Words = {
  title: string
  /** What someone wrote. */
  quote: string
  text: string
  /** Whose words they are. */
  by: Person
}

/** An objection as the person sees it who has the page open. */
export function describeObjection(
  objection: Objection,
  expense: Expense,
  people: readonly Person[],
  /** Whether they may edit the expense. */
  canEdit: boolean,
): Words {
  const { reason, answer, answeredBy, insistedAt, canAnswer, canAccept } =
    objection
  const by = find(people, objection.person)
  const creator = find(people, expense.createdBy)
  const answerer = answeredBy ? find(people, answeredBy) : undefined
  const isAll = hasPaid(expense, by.userId)
  const held =
    expense.splits.find(({ userId }) => userId === by.userId)
      ?.groupAmountOnHold ?? 0
  const share = `${by.isYou ? 'Your' : `${by.short}’s`} ${held ? formatAmount(held, expense.groupCurrency) : 'share'}`
  const say = (
    title: string,
    quote: string,
    ...text: (string | false | undefined)[]
  ) => ({
    title,
    quote,
    text: text.filter(Boolean).join(' '),
    by,
  })
  const answered = answerer && `${answerer.short} answered: “${answer}”`

  if (objection.endedAt) {
    return say(
      by.isYou
        ? 'Your objection has ended'
        : `${by.short}’s objection has ended`,
      reason,
    )
  }
  if (by.isYou) {
    const what = isAll ? 'The whole expense' : share
    if (answerer && !insistedAt) {
      return {
        ...say(
          `${answerer.short} answered you`,
          answer ?? '',
          `You wrote: “${reason}”`,
          `${what} stays on hold until you decide.`,
        ),
        by: answerer,
      }
    }
    return say(
      `${isAll ? 'This expense' : share} is on hold`,
      reason,
      isAll &&
        'You paid for this, so nobody owes anything for it until it’s sorted out.',
      answered && `${answered} You said it still isn’t right.`,
      canAccept &&
        `${creator.left ? 'The others' : creator.short} can correct the expense${answered ? '' : ' or answer you'}. If it was right after all, say so here.`,
    )
  }
  return say(
    insistedAt
      ? `${by.short} says this still isn’t right`
      : `${by.short} says this isn’t right`,
    reason,
    answered,
    isAll
      ? `${by.short} paid for this, so the whole expense is on hold.`
      : `${share} is on hold.`,
    by.left && `${by.short} has left the group.`,
    canEdit && 'If there’s a mistake, edit the expense.',
    canAnswer && `If it’s right, answer ${by.short} and add the receipt.`,
    !by.left &&
      answered !== undefined &&
      !insistedAt &&
      `Now it’s up to ${by.short}.`,
  )
}

/** What saying that it's right does, for the person who objected. */
export function describeAccepting(
  objection: Objection,
  expense: Expense,
  people: readonly Person[],
): string {
  const { payers, splits, groupCurrency } = expense
  const you = objection.person.id
  const others = openOnes(expense).filter(({ id }) => id !== objection.id)
  const inWords = () => {
    const payer = others.find(({ person }) => hasPaid(expense, person.id))
    if (payer) {
      const { short } = find(people, payer.person)
      return `The expense stays on hold, because ${short}, who paid for it, says it isn’t right.`
    }
    // What was on hold for them stays so, and with it a part of the others'.
    const isStuck = [...payers, ...splits].some(
      ({ userId, groupAmountOnHold }) =>
        groupAmountOnHold > 0 &&
        people.some((one) => one.userId === userId && one.left),
    )
    if (isStuck) {
      return 'Your objection ends. What is on hold for someone who left the group can stay on hold.'
    }
    const money = (amount: number) => shownAmount(amount, groupCurrency)
    const share = splits.find(({ userId }) => userId === you)?.groupAmount ?? 0
    const paid = payers.find(({ userId }) => userId === you)?.groupAmount
    if (paid !== undefined) {
      if (others.length > 0) {
        return 'The expense counts again, except for what others say isn’t right.'
      }
      const net = paid - share
      return `The expense counts again, so ${net > 0 ? `you get back ${money(net)}` : net < 0 ? `you owe ${money(-net)}` : 'you’re even'}.`
    }
    const [payer1, ...more] = payers
    const to =
      payer1 && more.length === 0
        ? `${find(people, { id: payer1.userId, displayName: payer1.displayName }).short} `
        : ''
    return `Your share counts again, so you owe ${to}${money(share)}.`
  }
  return `${inWords()} You can only object again if the expense is changed.`
}

type ObjectingWords = { label: string; help: string; action: string }

/** Who can read an objection, and what it puts on hold. */
export function describeObjecting(
  expense: Expense,
  people: readonly Person[],
  you: string,
  groupName: string,
): ObjectingWords {
  const { payers, splits, createdBy, groupCurrency } = expense
  const creator = find(people, createdBy)
  const label = creator.left
    ? `Everyone in ${groupName} can read this`
    : `${creator.short} and the rest of ${groupName} can read this`
  if (hasPaid(expense, you)) {
    return {
      label,
      help: 'You paid for this, so the whole expense goes on hold: nobody owes anything for it until this is sorted out.',
      action: 'Put the expense on hold',
    }
  }
  const share = splits.find(({ userId }) => userId === you)?.groupAmount ?? 0
  const money = shownAmount(share, groupCurrency)
  const action = 'Put my share on hold'
  if (openOnes(expense).some(({ person }) => hasPaid(expense, person.id))) {
    return {
      label,
      help: `The whole expense is on hold already. Your ${money} then stays on hold until this is sorted out too.`,
      action,
    }
  }
  const others = people.filter(
    ({ userId, isYou }) =>
      !isYou &&
      !payers.some((payer) => payer.userId === userId) &&
      splits.some((split) => split.userId === userId),
  )
  const unchanged =
    others.length > MOST_NAMES
      ? 'the others'
      : names.format(others.map(({ short }) => short))
  return {
    label,
    help: `Your ${money} goes on hold, so you don’t owe it until this is sorted out.${unchanged && ` Nothing changes for ${unchanged}.`}`,
    action,
  }
}

/** Such as "Kofi and Esi say this isn’t right". */
export function whoObjects(
  objectors: readonly { isYou: boolean; name: string }[],
): string {
  if (objectors.length > MOST_NAMES) {
    return `${objectors.length} people say this isn’t right`
  }
  const isOne = objectors.length === 1 && !objectors[0]?.isYou
  const list = names.format(
    objectors.map(({ isYou, name }) => (isYou ? 'you' : name)),
  )
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} ${isOne ? 'says' : 'say'} this isn’t right`
}

/** What saving an edit does to what is on hold. Nothing when nothing is. */
export function describeEditing(
  expense: Expense,
  people: readonly Person[],
): string | undefined {
  const { groupAmountOnHold, groupCurrency } = expense
  if (groupAmountOnHold === 0) return undefined
  const objectors = openOnes(expense).map(({ person }) => find(people, person))
  const onHold = `${shownAmount(groupAmountOnHold, groupCurrency)} of it is on hold.`
  const [first, ...more] = objectors
  if (!first) return onHold
  const who = whoObjects(
    objectors.map(({ isYou, short }) => ({ isYou, name: short })),
  )
  const them =
    more.length > 0 ? 'one of them' : first.isYou ? 'you' : first.short
  const whose = more.length === 0 && first.isYou ? 'your' : 'their'
  return `${who}, so ${onHold} If you change what ${them} paid or ${more.length === 0 && first.isYou ? 'owe' : 'owes'}, or who paid, saving ends ${whose} objection. Any other change leaves it on hold.`
}

/** Why something about an objection wasn't saved. */
export function describeObjectionError(error: Error): string {
  if (!(error instanceof ApiError) || error.status >= 500) {
    return 'We can’t tell whether that was saved. Try again to be sure.'
  }
  switch (error.code) {
    case 'EDIT_CONFLICT':
      return 'This expense was changed in the meantime. Try again to see it as it is now.'
    case 'ALREADY_SETTLED_UP':
      return 'You’ve settled up since this expense was added or last changed for you, so you can’t object to it any more.'
    case 'FORMER_MEMBER_BALANCE':
      return 'Someone in this expense has left the group. Putting it on hold would change what they owe or are owed, so you can’t object to it.'
    case 'INVALID_STATE_TRANSITION':
      return 'This changed in the meantime. Here is how it stands now.'
    case 'ARCHIVED_GROUP':
      return 'This group has been archived, so nothing in it can be changed.'
    case 'EXPENSE_NOT_FOUND':
      return 'This expense has been deleted.'
    case 'OBJECTION_NOT_FOUND':
      return 'This objection is no longer there.'
    case 'VALIDATION_ERROR':
      return formErrors(error, ['reason', 'answer']).general.join(' ')
  }
  return describeFailure(error)
}
