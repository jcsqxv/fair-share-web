import { Loading } from '@/components/Loading'
import { LogoBar } from '@/components/Logo'

/**
 * While finding out who is signed in. index.html draws the same, for before the
 * app has arrived.
 */
export function Opening() {
  return (
    <div className="min-h-svh">
      <LogoBar isOpening />
      <div className="page-content">
        <Loading label="Opening FairShare…" />
      </div>
    </div>
  )
}
