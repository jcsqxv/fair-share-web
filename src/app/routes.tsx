import { Link, type RouteObject } from 'react-router'

import { RequireAuth } from '@/auth/RequireAuth'
import { Placeholder } from '@/pages/Placeholder'
import { Layout } from './Layout'

// Invite links and emails from the API point at the paths marked "linked", so
// renaming one breaks messages people already have.
export const routes: RouteObject[] = [
  // Linked, and works without signing in.
  { path: '/unsubscribe', element: <Placeholder title="Unsubscribe" /> },
  {
    element: <RequireAuth />,
    children: [
      // Seen only for a moment: main.tsx moves on to where the person was
      // going. The link is for anyone who opens this address by hand.
      { path: '/auth/callback', element: <Link to="/">Go to FairShare</Link> },
      {
        element: <Layout />,
        children: [
          { path: '/', element: <Placeholder title="Groups" /> },
          // Linked.
          {
            path: '/join/:code',
            element: <Placeholder title="Join a group" />,
          },
          { path: '/groups/:id', element: <Placeholder title="Group" /> },
          {
            path: '/groups/:id/balances',
            element: <Placeholder title="Balances" />,
          },
          {
            path: '/groups/:id/expenses/:expenseId',
            element: <Placeholder title="Expense" />,
          },
          {
            path: '/groups/:id/settlements/:settlementId',
            element: <Placeholder title="Settlement" />,
          },
          {
            path: '/groups/:id/recurring-expenses/:recurringId',
            element: <Placeholder title="Recurring expense" />,
          },
          {
            path: '/groups/:id/join-requests',
            element: <Placeholder title="Join requests" />,
          },
        ],
      },
    ],
  },
  { path: '*', element: <Placeholder title="Page not found" /> },
]
