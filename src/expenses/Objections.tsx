import { useId, type ReactNode } from 'react'

import type { Shape } from '@/account/shapes'
import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { ShapeArt } from '@/components/ShapeArt'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { formatAmount } from '@/money/money'
import { heard } from '@/money/heard'
import { useHidden } from '@/money/hidden'
import type { Person } from './draft'
import {
  describeAccepting,
  describeObjection,
  describeObjectionError,
  type Objection,
} from './describeObjection'
import { useFocusAfter, type Drafts } from './useDrafts'
import { useObjectionStep } from './useObjections'
import { WordsForm } from './WordsForm'

type Expense = components['schemas']['ExpenseDetailDTO']

type ObjectionsProps = {
  expense: Expense
  people: readonly Person[]
  shapes: ReadonlyMap<string, Shape>
  groupName: string
  /** Whether the person may edit the expense. */
  canEdit: boolean
  drafts: Drafts
}

/** What is on hold in an expense: a block for each person who objects. */
export function Objections(props: ObjectionsProps) {
  useHidden()
  const { expense, drafts } = props
  const { deleted, groupAmountOnHold, groupCurrency } = expense
  const shown = expense.objections.filter(
    // One that ended while an answer was being written says so.
    ({ id, endedAt }) => (!endedAt && !deleted) || drafts.get(id),
  )
  if (shown.length > 0) {
    return (
      <div className="mt-1 grid gap-1">
        {shown.map((objection) => (
          <ObjectionBlock key={objection.id} {...props} objection={objection} />
        ))}
      </div>
    )
  }
  if (deleted || groupAmountOnHold === 0) return null
  return (
    <div className="mt-1">
      <WaitingBlock
        title={`${formatAmount(groupAmountOnHold, groupCurrency)} is on hold`}
      />
    </div>
  )
}

type WaitingBlockProps = {
  title: string
  shape?: Shape | undefined
  children?: ReactNode
}

function WaitingBlock({ title, shape, children }: WaitingBlockProps) {
  const id = useId()
  return (
    <section
      aria-labelledby={id}
      className="block-waiting relative min-w-0 overflow-hidden px-5 py-5 md:px-10 md:py-6"
    >
      {shape && (
        <ShapeArt
          shape={shape}
          className="absolute right-0 bottom-0 h-[52%] max-h-80 max-w-full fill-waiting-shape md:h-[86%]"
        />
      )}
      <div className="relative flex flex-col items-start gap-2.5 text-md">
        <h2
          id={id}
          className="text-2xl leading-tight wrap-anywhere md:text-[1.75rem]"
        >
          {heard(title)}
        </h2>
        {children}
      </div>
    </section>
  )
}

function ObjectionBlock({
  objection,
  expense,
  people,
  shapes,
  groupName,
  canEdit,
  drafts,
}: ObjectionsProps & { objection: Objection }) {
  const { id, canAnswer, canAccept, canInsist } = objection
  useHidden()
  const tell = useTell()
  const { title, quote, text, by } = describeObjection(
    objection,
    expense,
    people,
    canEdit,
  )
  const step = useObjectionStep(expense, ({ kind }) => {
    drafts.set(id, undefined)
    tell(
      kind === 'answer'
        ? `We’ll tell ${by.short}`
        : kind === 'insist'
          ? 'It stays on hold'
          : 'You said it’s right',
      { takesFocus: true },
    )
  })
  const draft = drafts.get(id)
  const trigger = useFocusAfter(draft !== undefined)
  const problem = step.error ? describeObjectionError(step.error) : undefined
  return (
    <WaitingBlock title={title} shape={shapes.get(by.userId)}>
      <p className="max-w-3xl text-lg leading-snug font-medium wrap-anywhere whitespace-pre-line md:text-xl">
        “{quote}”
      </p>
      {draft ? (
        <div className="mt-1 w-full max-w-2xl">
          <WordsForm
            isOnBlock
            label={`Your answer, for everyone in ${groupName}`}
            help={
              canAnswer
                ? `You can answer once. After that ${by.short} decides, or ${canEdit ? 'you edit the expense' : 'the expense is changed'}.`
                : ''
            }
            action="Send my answer"
            missing="Write your answer"
            text={draft.text}
            onTextChange={(words) => drafts.set(id, { ...draft, text: words })}
            problem={
              problem ||
              (canAnswer || step.isPending
                ? undefined
                : 'This changed in the meantime, so you can’t answer it any more.')
            }
            error={step.error}
            canSend={canAnswer}
            isSending={step.isPending}
            onSend={(answer) => step.mutate({ kind: 'answer', id, answer })}
            onBack={() => {
              step.reset()
              drafts.set(id, undefined)
            }}
          />
        </div>
      ) : (
        <>
          {text && (
            <p className="max-w-2xl leading-normal wrap-anywhere whitespace-pre-line">
              {heard(text)}
            </p>
          )}
          {problem && (
            <p role="alert" className="font-medium">
              {problem}
              <ErrorReference error={step.error} />
            </p>
          )}
          <div className="mt-2.5 flex w-full flex-wrap gap-2 empty:hidden max-md:*:flex-auto">
            {canAnswer && (
              <Button
                ref={trigger}
                size="lg"
                disabled={step.isPending}
                onClick={() => {
                  step.reset()
                  drafts.set(id, { text: '', version: expense.version })
                }}
              >
                Answer {by.short}
              </Button>
            )}
            {canAccept && (
              <ConfirmDialog
                trigger={
                  <Button
                    size="lg"
                    variant={canInsist ? 'default' : 'outline'}
                    className={canInsist ? undefined : onBlock}
                    disabled={step.isPending}
                  >
                    {canInsist ? 'It’s right' : 'It’s right after all'}
                  </Button>
                }
                title="Is this expense right?"
                description={describeAccepting(objection, expense, people)}
                confirmLabel="Yes, it’s right"
                dismissLabel="Go back"
                onConfirm={() => step.mutate({ kind: 'accept', id })}
              />
            )}
            {canInsist && (
              <Button
                size="lg"
                variant="outline"
                className={onBlock}
                disabled={step.isPending}
                onClick={() => step.mutate({ kind: 'insist', id })}
              >
                Still not right
              </Button>
            )}
          </div>
        </>
      )}
    </WaitingBlock>
  )
}

const onBlock = 'border-foreground text-foreground'
