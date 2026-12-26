// Stands in for a screen that isn't built yet.
export function Placeholder({ title }: { title: string }) {
  return (
    <>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-muted-foreground">Not built yet.</p>
    </>
  )
}
