import { useId, useRef, useState, type ReactNode } from 'react'

import { useIsWide } from '@/app/useIsWide'
import { Button } from '@/components/ui/button'
import { OptionButtons } from './OptionButtons'
import { SearchBox } from './SearchBox'
import type { Option } from './useChoices'

type ShownFilter = {
  label: string
  options: readonly Option[]
  value: string
  onChange: (value: string) => void
  /** Under the options, such as dates to fill in. */
  children?: ReactNode
}

type ListToolsProps = {
  /** What can be searched, such as "Search members". */
  label: string
  query: string
  onQuery: (query: string) => void
  filters: readonly ShownFilter[]
  /** How many filters are on. */
  count: number
  onClear: () => void
  /** What is left, once that is known. */
  found: string | undefined
}

/** Above a list: a search, and the filters behind a button. */
export function ListTools({
  label,
  query,
  onQuery,
  filters,
  count,
  onClear,
  found,
}: ListToolsProps) {
  const [isOpen, setOpen] = useState(false)
  const isWide = useIsWide()
  const canSort = filters.some(({ label }) => label === 'Order')
  const panel = useId()
  const tools = useRef<HTMLDivElement>(null)
  const isOn = query !== '' || count > 0
  const on = count > 0 ? `, ${count} on` : ''
  return (
    <div className="mb-3">
      <div ref={tools} className="flex flex-wrap gap-2 md:flex-nowrap">
        <SearchBox label={label} query={query} onQuery={onQuery} />
        {filters.length > 0 && (
          <Button
            variant="outline"
            className="px-3.5 md:px-5"
            aria-expanded={isOpen}
            aria-controls={isOpen ? panel : undefined}
            onClick={() => setOpen(!isOpen)}
          >
            {isWide && canSort ? 'Filter and sort' : 'Filter'}
            {on}
          </Button>
        )}
      </div>
      {isOpen && (
        <div id={panel} className="mt-3 grid gap-4 bg-muted p-4 md:p-5">
          {filters.map(({ children, ...filter }) => (
            <div key={filter.label}>
              <p aria-hidden="true" className="mb-1.5">
                {filter.label}
              </p>
              <OptionButtons {...filter} />
              {children}
            </div>
          ))}
        </div>
      )}
      <div
        className={`flex flex-wrap items-center gap-x-3 ${isOn ? 'mt-1.5 min-h-11' : ''}`}
      >
        {/* Always here, so that a screen reader says what is found. */}
        <p role="status" className="wrap-anywhere">
          {isOn && found}
        </p>
        {isOn && (
          <button
            type="button"
            className="min-h-11 cursor-pointer underline underline-offset-4 hover:decoration-2"
            onClick={() => {
              onClear()
              // The button that was pressed goes away.
              tools.current?.querySelector('input')?.focus()
            }}
          >
            Clear all
          </button>
        )}
      </div>
    </div>
  )
}
