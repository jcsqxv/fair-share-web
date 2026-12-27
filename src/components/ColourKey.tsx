import { ChevronDownIcon } from 'lucide-react'

const colours = [
  {
    className: 'bg-you',
    name: 'You',
    meaning: 'Your money, your share, and the main button',
  },
  {
    className: 'bg-other',
    name: 'Someone else',
    meaning: 'Another person: what they owe, or what you owe them',
  },
  {
    className: 'bg-waiting',
    name: 'Waiting',
    meaning: 'Someone has to act: check a payment, answer a request',
  },
  {
    className: 'block-problem',
    name: 'Problem',
    meaning: 'Disputed, or something is blocking you',
  },
  {
    className: 'bg-settled',
    name: 'Settled',
    meaning: 'Done, or several small amounts grouped together',
  },
]

/** Explains the colours of the blocks above it, closed until asked. */
export function ColourKey() {
  return (
    <details className="group border-b px-5 md:px-10">
      <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3.5 font-bold md:min-h-14 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="flex gap-0.75">
          {colours.map(({ name, className }) => (
            <span
              key={name}
              // Too small here for the bar of a problem.
              className={`size-3.5 ${className === 'block-problem' ? 'bg-problem' : className}`}
            />
          ))}
        </span>
        What the colours mean
        <ChevronDownIcon
          aria-hidden="true"
          strokeWidth={2.75}
          className="-ml-1 size-4.5 group-open:rotate-180"
        />
      </summary>
      <ul className="grid gap-x-8 gap-y-4 pt-2 pb-6 md:grid-cols-[repeat(auto-fit,minmax(21rem,1fr))]">
        {colours.map(({ name, meaning, className }) => (
          <li key={name} className="flex gap-3.5">
            <span
              aria-hidden="true"
              className={`size-11 shrink-0 ${className}`}
            />
            <span>
              <span className="block text-lg leading-tight font-extrabold">
                {name}
              </span>
              <span className="block leading-snug text-muted-foreground">
                {meaning}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
