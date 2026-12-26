import { usePageTitle } from '@/app/usePageTitle'

type PlaceholderProps = { title: string }

/** Stands in for a screen that isn't built yet. */
export function Placeholder({ title }: PlaceholderProps) {
  usePageTitle(title)
  return (
    <div>
      <h1 className="text-[1.75rem] sm:text-[2.125rem]">{title}</h1>
      <NotBuilt />
    </div>
  )
}

/** The same inside a group, whose frame has the page's title and main heading. */
export function TabPlaceholder({ title }: PlaceholderProps) {
  return (
    <div>
      <h2 className="text-xl">{title}</h2>
      <NotBuilt />
    </div>
  )
}

function NotBuilt() {
  return <p className="mt-2 text-muted-foreground">Not built yet.</p>
}
