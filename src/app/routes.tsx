import type { ReactNode } from 'react'
import type { RouteObject } from 'react-router'

import { AccountPage } from '@/account/AccountPage'
import { ActivityPage } from '@/activity/ActivityPage'
import { sections } from '@/account/sections'
import { Callback } from '@/auth/Callback'
import { RequireAuth } from '@/auth/RequireAuth'
import { BalancesPage } from '@/balances/BalancesPage'
import { WorkedOutPage } from '@/balances/WorkedOutPage'
import { AddExpensePage } from '@/expenses/AddExpensePage'
import { EditExpensePage } from '@/expenses/EditExpensePage'
import { ExpensePage } from '@/expenses/ExpensePage'
import { GroupHomePage } from '@/groups/GroupHomePage'
import { GroupLayout } from '@/groups/GroupLayout'
import { GroupsPage } from '@/groups/GroupsPage'
import { NewGroupPage } from '@/groups/NewGroupPage'
import { PeoplePage } from '@/groups/PeoplePage'
import { SettingsPage } from '@/groups/SettingsPage'
import { InvitePage } from '@/invites/InvitePage'
import { JoinPage } from '@/invites/JoinPage'
import { RequireCurrencies } from '@/money/RequireCurrencies'
import { NotificationsPage } from '@/notifications/NotificationsPage'
import { NotFound } from '@/pages/NotFound'
import { Placeholder } from '@/pages/Placeholder'
import { EditRecurringPage } from '@/recurring/EditRecurringPage'
import { RecurringPage } from '@/recurring/RecurringPage'
import { PaymentPage } from '@/settlements/PaymentPage'
import { PayPage } from '@/settlements/PayPage'
import { PayTitle } from '@/settlements/PayTitle'
import { Layout } from './Layout'
import { Moved } from './Moved'
import { accountPlace, notificationsPlace, type Place } from './place'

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

const tab = (path: string, title: string, element: ReactNode): RouteObject => ({
  path,
  element,
  handle: { title, up: '/', isTab: true } satisfies Place,
})

/** An address that messages or bookmarks may still have. */
const moved = (from: string, title: string, to: string): RouteObject =>
  tab(from, title, <Moved to={to} />)

// Invite links and emails from the API point at the paths marked "linked", so
// renaming one breaks messages people already have.
export const routes: RouteObject[] = [
  // Linked, and works without signing in.
  page('/unsubscribe', 'Unsubscribe'),
  {
    element: <RequireAuth />,
    children: [
      { path: '/auth/callback', element: <Callback /> },
      {
        element: <Layout />,
        children: [
          {
            element: <RequireCurrencies />,
            children: [
              {
                path: '/',
                element: <GroupsPage />,
                handle: { title: 'Home' } satisfies Place,
              },
            ],
          },
          {
            path: '/notifications',
            element: <NotificationsPage />,
            handle: notificationsPlace,
          },
          {
            path: '/notifications/:notificationId',
            element: <NotificationsPage />,
            handle: {
              title: 'Notification',
              up: '/notifications',
              partOf: notificationsPlace,
            } satisfies Place,
          },
          {
            path: '/account',
            element: <AccountPage />,
            handle: accountPlace,
          },
          ...sections.map(({ id, title }) => ({
            path: `/account/${id}`,
            element: <AccountPage section={id} />,
            handle: {
              title,
              up: '/account',
              partOf: accountPlace,
            } satisfies Place,
          })),
          {
            path: '/groups/new',
            element: <NewGroupPage />,
            handle: { title: 'New group', up: '/', task: true } satisfies Place,
          },
          {
            path: '/join',
            element: <JoinPage />,
            handle: { title: 'Join a group', up: '/', task: true },
          },
          // Linked.
          {
            path: '/join/:code',
            element: <InvitePage />,
            handle: { title: 'Join a group', up: '/', task: true },
          },
          {
            path: group,
            element: <GroupLayout />,
            children: [
              // Linked.
              tab(group, 'Expenses', <GroupHomePage />),
              tab(`${group}/balances`, 'Balances', <BalancesPage />),
              {
                path: `${group}/expenses/:expenseId`,
                element: <ExpensePage />,
                handle: { title: 'Expense', up: group },
              },
              {
                path: `${group}/settlements/:settlementId`,
                element: <PaymentPage />,
                handle: { title: 'Payment', up: `${group}/balances` },
              },
              {
                path: `${group}/recurring-expenses/:recurringId`,
                element: <RecurringPage />,
                handle: { title: 'Recurring expense', up: group },
              },
              moved(`${group}/join-requests`, 'People', '/people'),
              // Not linked.
              {
                path: `${group}/balances/worked-out`,
                element: <WorkedOutPage />,
                handle: {
                  title: 'How it was worked out',
                  up: `${group}/balances`,
                  isInTab: true,
                } satisfies Place,
              },
              tab(`${group}/people`, 'People', <PeoplePage />),
              tab(`${group}/settings`, 'Settings', <SettingsPage />),
              {
                path: `${group}/activity`,
                element: <ActivityPage />,
                handle: { title: 'Activity', up: `${group}/settings` },
              },
              moved(`${group}/settlements`, 'Balances', '/balances'),
              moved(`${group}/recurring-expenses`, 'Expenses', ''),
              moved(`${group}/members`, 'People', '/people'),
              {
                path: `${group}/expenses/new`,
                element: <AddExpensePage />,
                handle: {
                  title: 'Add an expense',
                  up: group,
                  task: true,
                  barTitle: (name) => `Add to ${name}`,
                } satisfies Place,
              },
              {
                path: `${group}/expenses/:expenseId/edit`,
                element: <EditExpensePage />,
                handle: {
                  title: 'Edit expense',
                  up: `${group}/expenses/:expenseId`,
                  task: true,
                  barTitle: (_, name) => `Edit ${name}`,
                } satisfies Place,
              },
              {
                path: `${group}/settle`,
                element: <PayPage />,
                handle: {
                  title: 'Settle up',
                  up: `${group}/balances`,
                  task: true,
                  barTitle: () => <PayTitle />,
                } satisfies Place,
              },
              moved(
                `${group}/recurring-expenses/new`,
                'Add an expense',
                '/expenses/new',
              ),
              {
                path: `${group}/recurring-expenses/:recurringId/edit`,
                element: <EditRecurringPage />,
                handle: {
                  title: 'Edit recurring expense',
                  up: `${group}/recurring-expenses/:recurringId`,
                  task: true,
                  barTitle: (_, name) => `Edit ${name}`,
                } satisfies Place,
              },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
]
