import { Link, type RouteObject } from 'react-router'

import { RequireAuth } from '@/auth/RequireAuth'
import { BalancesPage } from '@/balances/BalancesPage'
import { AddExpensePage } from '@/expenses/AddExpensePage'
import { EditExpensePage } from '@/expenses/EditExpensePage'
import { ExpensePage } from '@/expenses/ExpensePage'
import { GroupHomePage } from '@/groups/GroupHomePage'
import { GroupLayout } from '@/groups/GroupLayout'
import { GroupsPage } from '@/groups/GroupsPage'
import { NewGroupPage } from '@/groups/NewGroupPage'
import { RequireCurrencies } from '@/money/RequireCurrencies'
import { NotFound } from '@/pages/NotFound'
import { Placeholder, TabPlaceholder } from '@/pages/Placeholder'
import { Layout } from './Layout'
import type { Place } from './place'

const page = (
  path: string,
  title: string,
  place?: Omit<Place, 'title'>,
): RouteObject => ({
  path,
  element: <Placeholder title={title} />,
  handle: { title, ...place },
})

const group = '/groups/:id'

const tab = (path: string, title: string, heading = title): RouteObject => ({
  path,
  element: <TabPlaceholder title={heading} />,
  handle: { title, up: '/', tab: path } satisfies Place,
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
          {
            element: <RequireCurrencies />,
            children: [
              {
                path: '/',
                element: <GroupsPage />,
                handle: { title: 'Your groups' } satisfies Place,
              },
            ],
          },
          page('/notifications', 'Notifications', { up: '/' }),
          page('/account', 'Account', { up: '/' }),
          {
            path: '/groups/new',
            element: <NewGroupPage />,
            handle: { title: 'New group', up: '/', task: true } satisfies Place,
          },
          // Linked.
          page('/join/:code', 'Join a group', { up: '/', task: true }),
          {
            path: group,
            element: <GroupLayout />,
            children: [
              // Linked.
              {
                path: group,
                element: <GroupHomePage />,
                handle: { title: 'Expenses', up: '/', tab: group },
              },
              {
                path: `${group}/balances`,
                element: <BalancesPage />,
                handle: {
                  title: 'Balances',
                  up: '/',
                  tab: `${group}/balances`,
                },
              },
              {
                path: `${group}/expenses/:expenseId`,
                element: <ExpensePage />,
                handle: { title: 'Expense', up: group, tab: group },
              },
              page(`${group}/settlements/:settlementId`, 'Settlement', {
                up: `${group}/settlements`,
                tab: `${group}/settlements`,
              }),
              page(
                `${group}/recurring-expenses/:recurringId`,
                'Recurring expense',
                {
                  up: `${group}/recurring-expenses`,
                  tab: `${group}/recurring-expenses`,
                },
              ),
              page(`${group}/join-requests`, 'Join requests', {
                up: `${group}/members`,
                tab: `${group}/members`,
              }),
              // Not linked.
              tab(`${group}/settlements`, 'Settlements'),
              tab(
                `${group}/recurring-expenses`,
                'Recurring',
                'Recurring expenses',
              ),
              tab(`${group}/members`, 'Members'),
              tab(`${group}/activity`, 'Activity'),
              tab(`${group}/settings`, 'Settings'),
              {
                path: `${group}/expenses/new`,
                element: <AddExpensePage />,
                handle: { title: 'Add an expense', up: group, task: true },
              },
              {
                path: `${group}/expenses/:expenseId/edit`,
                element: <EditExpensePage />,
                handle: {
                  title: 'Edit expense',
                  up: `${group}/expenses/:expenseId`,
                  task: true,
                },
              },
              page(`${group}/settle`, 'Settle up', {
                up: `${group}/balances`,
                task: true,
              }),
              page(`${group}/recurring-expenses/new`, 'New recurring expense', {
                up: `${group}/recurring-expenses`,
                task: true,
              }),
              page(
                `${group}/recurring-expenses/:recurringId/edit`,
                'Edit recurring expense',
                { up: `${group}/recurring-expenses/:recurringId`, task: true },
              ),
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
]
