import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react'

import { Avatar } from '@/components/ui/avatar'
import { SearchBox } from './SearchBox'
import type { Option } from './useChoices'
import { hasWords } from './words'

const MOST_BUTTONS = 6

type OptionButtonsProps = {
  label: string
  options: readonly Option[]
  value: string
  onChange: (value: string) => void
}

/** One of a few as buttons, or of many from a list with a search of its own. */
export function OptionButtons(props: OptionButtonsProps) {
  const { label, options, value, onChange } = props
  if (options.length > MOST_BUTTONS) return <OptionList {...props} />
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-12 max-w-full cursor-pointer border-b-3 border-transparent bg-background px-4 font-medium wrap-anywhere transition-colors hover:bg-settled aria-pressed:border-ink aria-pressed:bg-settled"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function OptionList({ label, options, value, onChange }: OptionButtonsProps) {
  const [isOpen, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const panel = useId()
  const opener = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isOpen) box.current?.querySelector('input')?.focus()
  }, [isOpen])

  const close = () => {
    setOpen(false)
    setQuery('')
    opener.current?.focus()
  }
  const chosen = options.find((option) => option.value === value) ?? options[0]
  const shown = query
    ? options.filter((option) => hasWords(query, option.label))
    : options
  const Chevron = isOpen ? ChevronUpIcon : ChevronDownIcon
  return (
    <div
      className="max-w-100"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) close()
      }}
    >
      <button
        ref={opener}
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panel : undefined}
        aria-label={`${label}: ${chosen?.label}`}
        onClick={() => (isOpen ? close() : setOpen(true))}
        className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 border-b-3 border-ink bg-background px-4 text-left font-medium"
      >
        <span className="min-w-0 wrap-anywhere">{chosen?.label}</span>
        <Chevron aria-hidden="true" className="size-5 shrink-0" />
      </button>
      {isOpen && (
        <div ref={box} id={panel} className="mt-1 bg-background p-2">
          <SearchBox
            label={`Search ${label.toLowerCase()}`}
            placeholder="Search"
            query={query}
            onQuery={setQuery}
            isInstant
          />
          <div
            role="group"
            aria-label={label}
            className="mt-2 max-h-70 overflow-y-auto"
          >
            {shown.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={option.value === value}
                onClick={() => {
                  onChange(option.value)
                  close()
                }}
                className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-3 py-1.5 text-left -outline-offset-3 hover:bg-muted aria-pressed:bg-settled aria-pressed:font-medium"
              >
                {option.shape && (
                  <Avatar
                    shape={option.shape}
                    tone={option.isYou ? 'you' : 'other'}
                    className="size-8"
                  />
                )}
                <span className="min-w-0 wrap-anywhere">{option.label}</span>
              </button>
            ))}
          </div>
          <p role="status" className="px-3 text-muted-foreground">
            {shown.length === 0 &&
              `${options.some(({ shape }) => shape) ? 'Nobody' : 'Nothing'} by that name.`}
          </p>
        </div>
      )}
    </div>
  )
}
