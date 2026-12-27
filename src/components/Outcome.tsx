import { useEffect, useRef } from 'react'

import type { Report } from './useOutcome'

export function Outcome({ report }: { report: Report }) {
  const box = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (report.takesFocus) box.current?.focus()
  }, [report])
  return (
    <p
      ref={box}
      role="status"
      tabIndex={-1}
      className={report.text ? 'mb-4 w-fit font-medium wrap-anywhere' : ''}
    >
      <span key={report.count}>{report.text}</span>
    </p>
  )
}
