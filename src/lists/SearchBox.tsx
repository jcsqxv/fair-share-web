import { useEffect, useRef, useState } from 'react'
import { SearchIcon } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { LONGEST_QUERY } from './useChoices'

const PAUSE = 300

type SearchBoxProps = {
  label: string
  placeholder?: string
  query: string
  onQuery: (query: string) => void
  /** Without waiting for a pause, when nothing has to be asked for. */
  isInstant?: boolean
}

export function SearchBox({
  label,
  placeholder = label,
  query,
  onQuery,
  isInstant = false,
}: SearchBoxProps) {
  const [text, setText] = useState(query)
  const [last, setLast] = useState(query)
  const [sent, setSent] = useState(query)
  // Cleared, or changed by going back. What was typed since it was sent stays.
  if (last !== query) {
    setLast(query)
    if (query !== sent) setText(query)
  }

  const send = useRef(onQuery)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    send.current = onQuery
  })
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <div className="relative min-w-0 flex-[1_1_8rem]">
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={LONGEST_QUERY}
        className="h-[max(--spacing(12),2.25em)] pr-3.5 pl-11"
        value={text}
        onChange={({ target: { value } }) => {
          setText(value)
          clearTimeout(timer.current)
          timer.current = setTimeout(
            () => {
              setSent(value.trim())
              send.current(value.trim())
            },
            isInstant ? 0 : PAUSE,
          )
        }}
      />
    </div>
  )
}
