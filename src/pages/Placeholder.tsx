import { usePageTitle } from '@/app/usePageTitle'
import { PageTitle } from '@/components/PageTitle'

type PlaceholderProps = { title: string }

/** Stands in for a screen that isn't built yet. */
export function Placeholder({ title }: PlaceholderProps) {
  usePageTitle(title)
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <NotBuilt />
    </>
  )
}

/** The same inside a group, whose frame has the page's title and main heading. */
export function TabPlaceholder({ title }: PlaceholderProps) {
  return (
    <>
      <h2 className="px-5 pt-2 text-[1.625rem] md:px-10">{title}</h2>
      <NotBuilt />
    </>
  )
}

function NotBuilt() {
  return (
    <p className="mt-2 px-5 pb-10 text-muted-foreground md:px-10">
      Not built yet.
    </p>
  )
}
