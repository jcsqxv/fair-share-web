import { usePageTitle } from '@/app/usePageTitle'
import { PageTitle } from '@/components/PageTitle'

type PlaceholderProps = { title: string }

/** Stands in for a screen that isn't built yet. */
export function Placeholder({ title }: PlaceholderProps) {
  usePageTitle(title)
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <p className="mt-2 px-5 pb-10 text-muted-foreground md:px-10">
        Not built yet.
      </p>
    </>
  )
}
