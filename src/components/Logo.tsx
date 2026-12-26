import { cn } from 'cn'

/** The balance line, with money owed on one side and owing on the other. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-heading text-[1.375rem] font-bold tracking-tight',
        className,
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.2em]">
        <rect x="11.2" y="1" width="1.6" height="22" className="fill-input" />
        <rect
          x="13"
          y="4"
          width="10"
          height="6"
          rx="1.5"
          className="fill-owed"
        />
        <rect x="4" y="14" width="7" height="6" rx="1.5" className="fill-owe" />
      </svg>
      FairShare
    </span>
  )
}
