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
import { keepOutcome } from '@/auth/keycloakPage'
import { getSession, returnPath, userManager } from '@/auth/session'
import './index.css'

// Renew a token that ran out while the tab was closed or asleep before the
// first render, so the sign-in screen doesn't show to someone signed in.
// Without an answer from Keycloak the app starts all the same.
await getSession().catch(() => null)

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
})
