import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from 'react-oidc-context'
import { createBrowserRouter, RouterProvider } from 'react-router'

import { withMovement } from '@/app/movement'
import { passPresses } from '@/app/passPresses'
import { queryClient } from '@/app/queryClient'
import { routes } from '@/app/routes'
import { getSession, returnPath, userManager } from '@/auth/session'
import './index.css'

// Renew a token that ran out while the tab was closed or asleep before the
// first render, so the sign-in screen doesn't show to someone signed in.
// Without an answer from Keycloak the app starts all the same.
await getSession().catch(() => null)

// One person's data must not stay in memory for the next.
userManager.events.addUserUnloaded(() => queryClient.clear())

passPresses()
const router = withMovement(createBrowserRouter(routes))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider
      userManager={userManager}
      onSigninCallback={(user) =>
        void router.navigate(returnPath(user?.state), { replace: true })
      }
    >
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </AuthProvider>
  </StrictMode>,
)
