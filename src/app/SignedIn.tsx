import { Layout } from './Layout'
import { Queries } from './Queries'

/** Everything around a page once someone is signed in. */
export function SignedIn() {
  return (
    <Queries>
      <Layout />
    </Queries>
  )
}
