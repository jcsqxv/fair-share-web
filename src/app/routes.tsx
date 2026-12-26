import { Link, type RouteObject } from 'react-router'

import { RequireAuth } from '@/auth/RequireAuth'
import { GroupLayout } from '@/groups/GroupLayout'
import { GroupsPage } from '@/groups/GroupsPage'
import { NewGroupPage } from '@/groups/NewGroupPage'
import { NotFound } from '@/pages/NotFound'
import { Placeholder, TabPlaceholder } from '@/pages/Placeholder'
import { Layout } from './Layout'

const page = (path: string, title: string): RouteObject => ({
  path,
  element: <Placeholder title={title} />,
})

const tab = (path: string, title: string): RouteObject => ({
  path,
  element: <TabPlaceholder title={title} />,
})

// Invite links and emails from the API point at the paths marked "linked", so
// renaming one breaks messages people already have.
export const routes: RouteObject[] = [
  // Linked, and works without signing in.
  page('/unsubscribe', 'Unsubscribe'),
  {
    element: <RequireAuth />,
    children: [
      // Seen only for a moment: main.tsx moves on to where the person was
      // going. The link is for anyone who opens this address by hand.
      { path: '/auth/callback', element: <Link to="/">Go to FairShare</Link> },
      {
        element: <Layout />,
        children: [
          { path: '/', element: <GroupsPage /> },
          page('/notifications', 'Notifications'),
          page('/account', 'Account'),
          { path: '/groups/new', element: <NewGroupPage /> },
          {
            path: '/groups/:id',
            element: <GroupLayout />,
            children: [
              // Linked.
              tab('/groups/:id', 'Group'),
              tab('/groups/:id/balances', 'Balances'),
              // Not linked.
              tab('/groups/:id/settlements', 'Settlements'),
              tab('/groups/:id/recurring-expenses', 'Recurring expenses'),
              tab('/groups/:id/members', 'Members'),
              tab('/groups/:id/activity', 'Activity'),
              tab('/groups/:id/settings', 'Settings'),
            ],
          },
          page('/groups/:id/expenses/new', 'Add an expense'),
          page('/groups/:id/expenses/:expenseId/edit', 'Edit expense'),
          page('/groups/:id/settle', 'Settle up'),
          page('/groups/:id/recurring-expenses/new', 'New recurring expense'),
          page(
            '/groups/:id/recurring-expenses/:recurringId/edit',
            'Edit recurring expense',
          ),
          // Linked.
          page('/join/:code', 'Join a group'),
          page('/groups/:id/expenses/:expenseId', 'Expense'),
          page('/groups/:id/settlements/:settlementId', 'Settlement'),
          page(
            '/groups/:id/recurring-expenses/:recurringId',
            'Recurring expense',
          ),
          page('/groups/:id/join-requests', 'Join requests'),
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
]
