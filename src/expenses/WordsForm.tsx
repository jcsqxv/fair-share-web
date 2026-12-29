import { useEffect, useRef, useState, type SubmitEvent } from 'react'

import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'

const LONGEST = 500

type WordsFormProps = {
  label: string
  help: string
  /** What sending does, such as "Send my answer". */
  action: string
  /** For when nothing was written. */
  missing: string
  text: string
  onTextChange: (text: string) => void
  /** What the person should know before they send it, or why they can't. */
  problem: string | undefined
  error: Error | null
  canSend: boolean
  isSending: boolean
  onSend: (text: string) => void
  onBack: () => void
  /** On a coloured block, whose colours it then takes. */
  isOnBlock?: boolean
}

/** Some words for everyone in the group, about an expense. */
export function WordsForm({
  label,
  help,
  action,
  missing,
  text,
  onTextChange,
  problem,
  error,
  canSend,
  isSending,
  onSend,
  onBack,
  isOnBlock = false,
}: WordsFormProps) {
  const [mistake, setMistake] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const message = useRef<HTMLParagraphElement>(null)
  useEffect(() => field.current?.focus(), [])
  useEffect(() => {
    if (problem) message.current?.focus()
  }, [problem, error])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (isSending || !canSend) return
    const words = text.trim()
    const found = !words
      ? missing
      : words.length > LONGEST
        ? `Use at most ${LONGEST} characters`
        : ''
    setMistake(found)
    if (found) field.current?.focus()
    else onSend(words)
  }

  const back = (
    <Button
      type="button"
      size="lg"
      variant="outline"
      disabled={isSending}
      onClick={text.trim() ? undefined : onBack}
      className={isOnBlock ? 'border-foreground text-foreground' : undefined}
    >
      Go back
    </Button>
  )
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4.5">
      {problem && (
        <p
          ref={message}
          role="alert"
          tabIndex={-1}
          className={`text-md font-medium outline-none ${isOnBlock ? '' : 'block-problem px-5 py-3.5'}`}
        >
          {problem}
          <ErrorReference error={error} />
        </p>
      )}
      <Field
        label={label}
        help={help}
        error={mistake}
        className={
          isOnBlock ? '[--muted-foreground:var(--foreground)]' : undefined
        }
      >
        {(control) => (
          <Textarea
            {...control}
            ref={field}
            rows={2}
            value={text}
            onChange={(event) => {
              setMistake('')
              onTextChange(event.target.value)
            }}
            className={isOnBlock ? 'bg-background text-ink' : undefined}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-2 max-md:*:flex-auto">
        {canSend && (
          <Button type="submit" size="lg" disabled={isSending}>
            {isSending ? 'Sending…' : action}
          </Button>
        )}
        {text.trim() ? (
          <ConfirmDialog
            trigger={back}
            title="Leave without saving?"
            description="What you wrote will be lost."
            confirmLabel="Leave"
            dismissLabel="Keep editing"
            destructive
            onConfirm={onBack}
          />
        ) : (
          back
        )}
      </div>
    </form>
  )
}
