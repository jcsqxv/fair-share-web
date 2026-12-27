import { Button } from './ui/button'

type ShowMoreProps = {
  shown: number
  total: number
  isLoading?: boolean
  onMore: () => void
}

/** Under a list that starts with a part of it. */
export function ShowMore({
  shown,
  total,
  isLoading = false,
  onMore,
}: ShowMoreProps) {
  if (shown >= total) return null
  return (
    <div className="mt-4 flex items-center gap-4.5">
      <Button variant="outline" disabled={isLoading} onClick={onMore}>
        {isLoading ? 'Loading…' : 'Show more'}
      </Button>
      <span>
        {shown} of {total}
      </span>
    </div>
  )
}
