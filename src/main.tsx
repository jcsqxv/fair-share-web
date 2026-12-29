import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from 'react-oidc-context'
import { createBrowserRouter, RouterProvider } from 'react-router'

// Follows a choice of light or dark made in another tab, on any page.
import '@/app/appearance'
import { watchPages } from '@/app/lazyPages'
import { withMovement } from '@/app/movement'
import { passPresses } from '@/app/passPresses'
import { routes } from '@/app/routes'
import { receiveConfirmation } from '@/auth/confirmDeletion'
import { finishDeletingSignIn } from '@/auth/deleteSignIn'
import { keepOutcome } from '@/auth/keycloakPage'
import { isOpenToAll } from '@/auth/openToAll'
import { getSession, returnPath, userManager } from '@/auth/session'
import './index.css'

// On its way to Keycloak again, so nothing of the app may show.
if (await finishDeletingSignIn()) await new Promise(() => undefined)

// Someone who has just confirmed that their account is to be deleted. Before the
// sign-in library sees the address, as this answer isn't one of its own.
const deleteNow = await receiveConfirmation()

// Renew a token that ran out while the tab was closed or asleep before the
// first render, so the sign-in screen doesn't show to someone signed in.
// Without an answer from Keycloak the app starts all the same.
const session = getSession().catch(() => null)
// These open to everyone, so a Keycloak that doesn't answer can't hold them up.
await (isOpenToAll(window.location.pathname)
  ? Promise.race([session, new Promise((go) => setTimeout(go, 2000))])
  : session)

passPresses()
const router = withMovement(createBrowserRouter(routes))
// Until its code is here, what index.html shows stays. Not awaited, as pages
// import from this file's chunk, which would then wait for itself.
void watchPages(router, routes).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AuthProvider
        userManager={userManager}
        onSigninCallback={(user) => {
          // Which the address then loses.
          keepOutcome(user?.state, window.location.search)
          void router.navigate(returnPath(user?.state), { replace: true })
        }}
      >
        <RouterProvider router={router} />
      </AuthProvider>
    </StrictMode>,
  )
  if (!deleteNow || router.state.errors) return
  // Leaving before every file has arrived would count as one that is missing,
  // and load the page again.
  if (document.readyState === 'complete') deleteNow()
  else window.addEventListener('load', deleteNow, { once: true })
})
