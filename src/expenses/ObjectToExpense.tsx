import { useTell } from '@/app/messages'
import type { components } from '@/api/schema'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import type { Person } from './draft'
import { describeObjecting, describeObjectionError } from './describeObjection'
import { useFocusAfter, type Drafts } from './useDrafts'
import { useObjectionStep } from './useObjections'
import { WordsForm } from './WordsForm'

const ABOUT = 'expense'

type ObjectToExpenseProps = {
  expense: components['schemas']['ExpenseDetailDTO']
  people: readonly Person[]
  you: string
  groupName: string
  drafts: Drafts
}

/** Where someone says that an expense isn't right, and why. */
export function ObjectToExpense({
  expense,
  people,
  you,
  groupName,
  drafts,
}: ObjectToExpenseProps) {
  const { canObject, deleted, version } = expense
  const tell = useTell()
  const draft = drafts.get(ABOUT)
  const object = useObjectionStep(expense, () => {
    drafts.set(ABOUT, undefined)
    tell('It’s on hold until this is sorted out', { takesFocus: true })
  })
  const trigger = useFocusAfter(draft !== undefined)

  if (!draft) {
    if (!canObject) return null
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 bg-muted px-4.5 py-3.5 text-md">
        <p>Is something wrong here?</p>
        <Button
          ref={trigger}
          variant="outline"
          onClick={() => {
            object.reset()
            drafts.set(ABOUT, { text: '', version })
          }}
        >
          This isn’t right
        </Button>
      </div>
    )
  }

  const isNewer = draft.version !== version
  const { label, help, action } = describeObjecting(
    expense,
    people,
    you,
    groupName,
  )
  const problem = deleted
    ? 'This expense has been deleted, so it doesn’t count any more.'
    : canObject && isNewer
      ? 'This expense was changed in the meantime. You now see it as it is. If it still isn’t right, send what you wrote.'
      : object.error && !isNewer
        ? describeObjectionError(object.error)
        : canObject || object.isPending
          ? undefined
          : isNewer
            ? 'This expense was changed in the meantime, and you can’t object to it as it is now.'
            : 'You can’t object to this expense any more.'
  return (
    <Section title="What isn’t right?">
      <WordsForm
        label={label}
        help={canObject ? help : ''}
        action={action}
        missing="Write what isn’t right"
        text={draft.text}
        onTextChange={(text) => drafts.set(ABOUT, { ...draft, text })}
        problem={problem || undefined}
        error={object.error}
        canSend={canObject}
        isSending={object.isPending}
        onSend={(reason) => {
          // They have seen this one now, whichever they started from.
          drafts.set(ABOUT, { ...draft, version })
          object.mutate({ kind: 'object', reason, version })
        }}
        onBack={() => drafts.set(ABOUT, undefined)}
      />
    </Section>
  )
}
