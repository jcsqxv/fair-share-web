import { useId, useRef, useState, type SubmitEvent } from 'react'

import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { describeAddError } from './describeComments'
import { useAddComment, type Subject } from './useComments'

const LONGEST = 500
/** From here on it says how many characters are left. */
const FEW = 50
const VERY_FEW = 10

type CommentFormProps = {
  subject: Subject
  groupName: string
  text: string
  onTextChange: (text: string) => void
  /** Why it can't be sent any more, if something changed meanwhile. */
  closed: string | undefined
  /** What else to know before writing one. */
  hint: string | undefined
}

export function CommentForm({
  subject,
  groupName,
  text,
  onTextChange,
  closed,
  hint,
}: CommentFormProps) {
  const [mistake, setMistake] = useState('')
  const [isAdded, setAdded] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  /** What was last sent, with its key, which a repeat of it needs again. */
  const sent = useRef({ text: '', key: '' })
  const hintId = useId()
  const add = useAddComment(subject, () => {
    sent.current = { text: '', key: '' }
    onTextChange('')
    setAdded(true)
    field.current?.focus({ preventScroll: true })
  })

  const words = text.trim()
  const left = LONGEST - words.length

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (add.isPending || closed) return
    const found = !words
      ? 'Write a comment first'
      : left < 0
        ? `Use at most ${LONGEST} characters`
        : ''
    setMistake(found)
    if (found) {
      field.current?.focus()
      return
    }
    if (sent.current.text !== words) {
      sent.current = { text: words, key: crypto.randomUUID() }
    }
    add.mutate({ text: words, idempotencyKey: sent.current.key })
  }

  const problem = add.error ? describeAddError(add.error) : closed
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3.5">
      {problem && (
        <p
          role="alert"
          className="block-problem px-5 py-3.5 text-md font-medium wrap-anywhere"
        >
          {problem}
          <ErrorReference error={add.error} />
        </p>
      )}
      <Field
        label={`Everyone in ${groupName} can read this`}
        error={mistake}
        help={left <= FEW && describeLeft(left)}
        className="[&>label]:wrap-anywhere"
      >
        {(control) => (
          <Textarea
            {...control}
            aria-describedby={
              [control['aria-describedby'], hint && hintId]
                .filter(Boolean)
                .join(' ') || undefined
            }
            ref={field}
            rows={2}
            value={text}
            // Not disabled, as that would lose the focus.
            readOnly={add.isPending}
            onChange={(event) => {
              setMistake('')
              setAdded(false)
              onTextChange(event.target.value)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey))
                return
              event.preventDefault()
              event.currentTarget.form?.requestSubmit()
            }}
          />
        )}
      </Field>
      {/* Not with every letter, or nobody could hear what they type. */}
      <p role="status" className="sr-only">
        {isAdded
          ? 'Comment added'
          : left < 0
            ? 'Too long'
            : left <= VERY_FEW
              ? `At most ${VERY_FEW} characters left`
              : left <= FEW && `At most ${FEW} characters left`}
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {!closed && (
          <Button
            type="submit"
            variant="outline"
            aria-disabled={add.isPending || undefined}
            className="max-md:w-full"
          >
            {add.isPending ? 'Sending…' : 'Comment'}
          </Button>
        )}
        {hint && (
          <p
            id={hintId}
            className="flex-[1_1_14rem] text-[0.9375rem] text-muted-foreground"
          >
            {hint}
          </p>
        )}
      </div>
    </form>
  )
}

function describeLeft(left: number): string {
  const count = Math.abs(left)
  const characters = `${count} character${count === 1 ? '' : 's'}`
  return left < 0 ? `${characters} too many` : `${characters} left`
}
