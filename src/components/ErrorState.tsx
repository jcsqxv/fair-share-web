import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { describeError } from '@/api/describeError'
import { ApiError } from '@/api/errors'
import { ErrorReference } from '@/components/ErrorReference'
import { Button } from '@/components/ui/button'
import { PlainPage } from './PlainPage'

type ErrorStateProps = {
  error: Error
  /** Completes "Couldn't load ...", such as "your groups". */
  what: string
  onRetry: () => void
  /** Below tabs, beside a list or in a section, where there is more to see. */
  isInside?: boolean
}

/** In place of what could not be loaded. */
export function ErrorState({
  error,
  what,
  onRetry,
  isInside = false,
}: ErrorStateProps) {
  const { title, message, canRetry } = describeError(error, what)
  const wait = useWait(error)

  return (
    <PlainPage
      isAlert
      // What asking again can't change isn't a fault.
      shapes={isInside ? 'none' : canRetry ? 'broken' : 'colour'}
      title={title}
      message={
        <>
          {message}
          <ErrorReference error={error} />
        </>
      }
    >
      {/* The countdown stays out of the alert, or it would be read out every
          second. */}
      {canRetry ? (
        <Button
          size="lg"
          className="max-md:w-full"
          disabled={wait > 0}
          onClick={onRetry}
        >
          {wait > 0 ? `Try again in ${clock(wait)}` : 'Try again'}
        </Button>
      ) : (
        <Button asChild size="lg" className="max-md:w-full">
          <Link to="/">Go to Home</Link>
        </Button>
      )}
    </PlainPage>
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
