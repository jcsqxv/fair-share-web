import { useLayoutEffect, useRef, useState } from 'react'

/** Two lines of what a group is for, and the rest when asked. */
export function GroupDescription({ children }: { children: string }) {
  const text = useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = useState(false)
  const [isCut, setIsCut] = useState(false)

  useLayoutEffect(() => {
    // Nothing is cut while it's open, but it still has to close.
    if (open) return
    const measure = () => {
      const { scrollHeight = 0, clientHeight = 0 } = text.current ?? {}
      setIsCut(scrollHeight > clientHeight + 2)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open, children])

  return (
    <>
      <p
        ref={text}
        className={`max-w-[70ch] wrap-anywhere whitespace-pre-line ${open ? '' : 'line-clamp-2'}`}
      >
        {children}
      </p>
      {isCut && (
        <button
          type="button"
          className="inline-flex min-h-11 cursor-pointer items-center text-foreground underline underline-offset-4 hover:decoration-2"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Less' : 'More'}
          <span className="sr-only"> of the description</span>
        </button>
      )}
    </>
  )
}
