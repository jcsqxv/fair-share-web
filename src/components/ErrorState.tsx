import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { describeError } from '@/api/describeError'
import { ApiError } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { BrokenLogoMark } from './Logo'
import { SplitPage } from './SplitPage'

type ErrorStateProps = {
  error: Error
  /** Completes "Couldn't load ...", such as "your groups". */
  what: string
  onRetry: () => void
}

/** Fills the page, in place of what could not be loaded. */
export function ErrorState({ error, what, onRetry }: ErrorStateProps) {
  const { title, message, canRetry } = describeError(error, what)
  const wait = useWait(error)

  return (
    <SplitPage
      art={<BrokenLogoMark className="w-full" />}
      artClassName="block-problem"
    >
      {/* The countdown stays outside, or it would be read out every second. */}
      <div role="alert">
        <h1 className="text-[min(2.875rem,11.5vw)] leading-none wrap-anywhere md:text-[min(4.5rem,4.7vw)]">
          {title}
        </h1>
        <p className="mt-4.5 mb-6.5 max-w-[38ch] text-lg text-muted-foreground md:text-xl">
          {message}
        </p>
      </div>
      {canRetry ? (
        <Button
          variant="strong"
          className="min-h-13.5 self-start px-7"
          disabled={wait > 0}
          onClick={onRetry}
        >
          {wait > 0 ? `Try again in ${clock(wait)}` : 'Try again'}
        </Button>
      ) : (
        <Button asChild variant="strong" className="min-h-13.5 self-start px-7">
          <Link to="/">Go to your groups</Link>
        </Button>
      )}
    </SplitPage>
  )
}

/** Seconds left before the API accepts another request. */
function useWait(error: Error): number {
  const seconds = (error instanceof ApiError && error.retryAfter) || 0
  const [wait, setWait] = useState(seconds)

  // Depends on the error itself, since a second one can ask for the same wait.
  useEffect(() => {
    // Counts to a set time, because timers slow down in a hidden tab.
    const end = Date.now() + seconds * 1000
    const update = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setWait(left)
      if (left === 0) clearInterval(timer)
    }
    const timer = setInterval(update, 1000)
    update()
    return () => clearInterval(timer)
  }, [error, seconds])

  return wait
}

function clock(seconds: number): string {
  if (seconds < 60) return `${seconds} s`
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
