import { useState } from 'react'
import { cn } from 'cn'

import { ApiError } from '@/api/errors'
import { Button } from '@/components/ui/button'

type ErrorReferenceProps = {
  /** Shows nothing unless the API's answer to this one had a reference. */
  error: unknown
  /** For a dark block, where the grey and the button have to be light. */
  onInk?: boolean
  className?: string
}

/**
 * What finds a failed request in the API's log, under the message about it. It
 * is made of spans, so that it can go inside a paragraph.
 */
export function ErrorReference({ error, ...props }: ErrorReferenceProps) {
  const reference = error instanceof ApiError ? error.reference : undefined
  if (!reference) return null
  // The key forgets that the one before was copied.
  return <Reference key={reference} reference={reference} {...props} />
}

function Reference({
  reference,
  onInk = false,
  className,
}: Omit<ErrorReferenceProps, 'error'> & { reference: string }) {
  const [isCopied, setIsCopied] = useState<boolean>()

  async function copy() {
    try {
      await navigator.clipboard.writeText(reference)
      setIsCopied(true)
    } catch {
      setIsCopied(false)
    }
  }

  return (
    <span
      className={cn(
        'mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm font-normal',
        onInk ? 'text-background/70' : 'text-muted-foreground',
        className,
      )}
    >
      <span>
        <span aria-hidden="true">
          Reference: <span className="select-all">{reference}</span>
        </span>
        {/* Letter by letter, not as words. */}
        <span className="sr-only select-none">
          Reference: {spell(reference)}
        </span>
      </span>
      <Button
        // Without this it would submit a form around it.
        type="button"
        variant="outline"
        className={cn('px-3.5', onInk && 'border-background text-background')}
        aria-label={isCopied ? undefined : 'Copy the reference'}
        onClick={() => void copy()}
      >
        {isCopied ? 'Copied' : 'Copy'}
      </Button>
      <span aria-live="polite" className={cn(isCopied !== false && 'sr-only')}>
        {isCopied === true && 'Reference copied'}
        {isCopied === false && 'Couldn’t copy it. Copy it yourself.'}
      </span>
    </span>
  )
}

const spell = (reference: string) =>
  reference
    .split('-')
    .map((half) => [...half].join(' '))
    .join(', ')
