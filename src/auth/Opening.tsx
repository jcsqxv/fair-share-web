import { LogoBar } from '@/components/Logo'

/** While finding out who is signed in. Only a slow answer gets words. */
export function Opening() {
  return (
    <div className="min-h-svh">
      <LogoBar />
      <p
        role="status"
        className="animate-appear-late px-5 py-6 text-muted-foreground md:px-10"
      >
        Opening FairShare…
      </p>
    </div>
  )
}
