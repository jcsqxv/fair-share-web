type ShareBarProps = {
  /** The person's part of the total, in the group's currency. */
  share: number
  total: number
  /** How big it is, and where. */
  className: string
}

/** The person's part of an expense, next to the rest. Not for hidden amounts. */
export function ShareBar({ share, total, className }: ShareBarProps) {
  const percent = (100 * share) / total
  const isAll = share >= total
  return (
    <span
      aria-hidden="true"
      data-slot="share-bar"
      data-tip={
        isAll
          ? 'All of this is yours'
          : `Your part is ${Math.round(percent)}% of this`
      }
      className={`flex ${className}`}
    >
      <span className="bg-you-icon" style={{ width: `${percent}%` }} />
      {!isAll && <span className="flex-1 bg-other-icon" />}
    </span>
  )
}
