type CountProps = {
  count: number
  /** At the corner of a shape, rather than beside a name. */
  isOnShape?: boolean
}

/** How much needs the person. Say it in words beside it. */
export function Count({ count, isOnShape = false }: CountProps) {
  if (count === 0) return null
  return (
    <span
      aria-hidden="true"
      className={`shrink-0 bg-waiting-icon px-1 text-center font-medium text-on-icon ${isOnShape ? 'absolute -top-2 -right-2 h-[min(1.25rem,24px)] min-w-[min(1.25rem,24px)] text-[min(0.8125rem,15px)] leading-[min(1.25rem,24px)]' : 'h-[1.25rem] min-w-[1.25rem] text-[0.8125rem] leading-[1.25rem]'}`}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}
