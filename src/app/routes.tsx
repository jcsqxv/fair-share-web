import type { RouteObject } from 'react-router'

import { sections } from '@/account/sections'
import { Callback } from '@/auth/Callback'
import { RequireAuth } from '@/auth/RequireAuth'
import { CrashPage, CrashScreen } from '@/pages/Crash'
import { NotFound } from '@/pages/NotFound'
import { lazyOpenPage, lazyPage } from './lazyPages'
import { Moved } from './Moved'
import { accountPlace, notificationsPlace, type Place } from './place'

const group = '/groups/:id'

const tab = (
  path: string,
  title: string,
  page: Pick<RouteObject, 'element' | 'lazy'>,
): RouteObject => ({
  path,
  ...page,
  handle: { title, up: '/', isTab: true } satisfies Place,
})

/** An address that messages or bookmarks may still have. */
const moved = (from: string, title: string, to: string): RouteObject =>
  tab(from, title, { element: <Moved to={to} /> })

// Invite links and emails from the API point at the paths marked "linked", so
// renaming one breaks messages people already have.
const inLayout: RouteObject[] = [
  {
    lazy: lazyPage(
      () => import('@/money/RequireCurrencies'),
      ({ RequireCurrencies }) => <RequireCurrencies />,
    ),
    children: [
      {
        path: '/',
        lazy: lazyPage(
          () => import('@/groups/GroupsPage'),
          ({ GroupsPage }) => <GroupsPage />,
        ),
        handle: { title: 'Home' } satisfies Place,
      },
    ],
  },
  {
    path: '/notifications',
    lazy: lazyPage(
      () => import('@/notifications/NotificationsPage'),
      ({ NotificationsPage }) => <NotificationsPage />,
    ),
    handle: notificationsPlace,
  },
  {
    path: '/notifications/:notificationId',
    lazy: lazyPage(
      () => import('@/notifications/NotificationsPage'),
      ({ NotificationsPage }) => <NotificationsPage />,
    ),
    handle: {
      title: 'Notification',
      up: '/notifications',
      partOf: notificationsPlace,
    } satisfies Place,
  },
  {
    path: '/account',
    lazy: lazyPage(
      () => import('@/account/AccountPage'),
      ({ AccountPage }) => <AccountPage />,
    ),
    handle: accountPlace,
  },
  ...sections.map(({ id, title }) => ({
    path: `/account/${id}`,
    lazy: lazyPage(
      () => import('@/account/AccountPage'),
      ({ AccountPage }) => <AccountPage section={id} />,
    ),
    handle: {
      title,
      up: '/account',
      partOf: accountPlace,
    } satisfies Place,
  })),
  // Linked from Keycloak's page for a new account, and open to everyone:
  // RequireAuth has a frame of its own for them.
  ...(['privacy', 'terms'] as const).map((name) => ({
    path: `/${name}`,
    lazy: lazyPage(
      () => import('@/legal/LegalPage'),
      ({ LegalPage }) => <LegalPage name={name} />,
    ),
    handle: {
      title: name === 'privacy' ? 'Privacy policy' : 'Terms',
      up: '/',
    } satisfies Place,
  })),
  {
    path: '/tour/:step?',
    lazy: lazyPage(
      () => import('@/tour/TourPage'),
      ({ TourPage }) => <TourPage />,
    ),
    handle: {
      title: 'How FairShare works',
      up: '/',
      task: true,
      isTour: true,
    } satisfies Place,
  },
  {
    path: '/groups/new',
    lazy: lazyPage(
      () => import('@/groups/NewGroupPage'),
      ({ NewGroupPage }) => <NewGroupPage />,
    ),
    handle: { title: 'New group', up: '/', task: true } satisfies Place,
  },
  {
    path: '/join',
    lazy: lazyPage(
      () => import('@/invites/JoinPage'),
      ({ JoinPage }) => <JoinPage />,
    ),
    handle: { title: 'Join a group', up: '/', task: true },
  },
  // Linked.
  {
    path: '/join/:code',
    lazy: lazyPage(
      () => import('@/invites/InvitePage'),
      ({ InvitePage }) => <InvitePage />,
    ),
    handle: {
      title: 'Join a group',
      up: '/',
      task: true,
      isAlone: true,
    } satisfies Place,
  },
  {
    path: group,
    lazy: lazyPage(
      () => import('@/groups/GroupLayout'),
      ({ GroupLayout }) => <GroupLayout />,
    ),
    children: [
      // Linked.
      tab(group, 'Expenses', {
        lazy: lazyPage(
          () => import('@/groups/GroupHomePage'),
          ({ GroupHomePage }) => <GroupHomePage />,
        ),
      }),
      tab(`${group}/balances`, 'Balances', {
        lazy: lazyPage(
          () => import('@/balances/BalancesPage'),
          ({ BalancesPage }) => <BalancesPage />,
        ),
      }),
      {
        path: `${group}/expenses/:expenseId`,
        lazy: lazyPage(
          () => import('@/expenses/ExpensePage'),
          ({ ExpensePage }) => <ExpensePage />,
        ),
        handle: { title: 'Expense', up: group },
      },
      {
        path: `${group}/settlements/:settlementId`,
        lazy: lazyPage(
          () => import('@/settlements/PaymentPage'),
          ({ PaymentPage }) => <PaymentPage />,
        ),
        handle: { title: 'Payment', up: `${group}/balances` },
      },
      {
        path: `${group}/settlements/:settlementId/proof`,
        lazy: lazyPage(
          () => import('@/settlements/ProofPage'),
          ({ ProofPage }) => <ProofPage />,
        ),
        handle: {
          title: 'New proof',
          up: `${group}/settlements/:settlementId`,
          task: true,
          isPayment: true,
        } satisfies Place,
      },
      {
        path: `${group}/recurring-expenses/:recurringId`,
        lazy: lazyPage(
          () => import('@/recurring/RecurringPage'),
          ({ RecurringPage }) => <RecurringPage />,
        ),
        handle: { title: 'Recurring expense', up: group },
      },
      moved(`${group}/join-requests`, 'People', '/people'),
      // Not linked.
      {
        path: `${group}/balances/worked-out`,
        lazy: lazyPage(
          () => import('@/balances/WorkedOutPage'),
          ({ WorkedOutPage }) => <WorkedOutPage />,
        ),
        handle: {
          title: 'How it was worked out',
          up: `${group}/balances`,
          isInTab: true,
        } satisfies Place,
      },
      tab(`${group}/people`, 'People', {
        lazy: lazyPage(
          () => import('@/groups/PeoplePage'),
          ({ PeoplePage }) => <PeoplePage />,
        ),
      }),
      tab(`${group}/settings`, 'Settings', {
        lazy: lazyPage(
          () => import('@/groups/SettingsPage'),
          ({ SettingsPage }) => <SettingsPage />,
        ),
      }),
      {
        path: `${group}/activity`,
        lazy: lazyPage(
          () => import('@/activity/ActivityPage'),
          ({ ActivityPage }) => <ActivityPage />,
        ),
        handle: { title: 'Activity', up: `${group}/settings` },
      },
      moved(`${group}/settlements`, 'Balances', '/balances'),
      moved(`${group}/recurring-expenses`, 'Expenses', ''),
      moved(`${group}/members`, 'People', '/people'),
      {
        path: `${group}/expenses/new`,
        lazy: lazyPage(
          () => import('@/expenses/AddExpensePage'),
          ({ AddExpensePage }) => <AddExpensePage />,
        ),
        handle: {
          title: 'Add an expense',
          up: group,
          task: true,
          barTitle: (name) => `Add to ${name}`,
        } satisfies Place,
      },
      {
        path: `${group}/expenses/:expenseId/edit`,
        lazy: lazyPage(
          () => import('@/expenses/EditExpensePage'),
          ({ EditExpensePage }) => <EditExpensePage />,
        ),
        handle: {
          title: 'Edit expense',
          up: `${group}/expenses/:expenseId`,
          task: true,
          barTitle: (_, name) => `Edit ${name}`,
        } satisfies Place,
      },
      {
        path: `${group}/settle`,
        lazy: lazyPage(
          () => {
            // Where paying leads, so that it's there once the payment is made.
            void import('@/settlements/PaymentPage').catch(() => undefined)
            return import('@/settlements/PayPage')
          },
          ({ PayPage }) => <PayPage />,
        ),
        handle: {
          title: 'Settle up',
          up: `${group}/balances`,
          task: true,
          isPayment: true,
        } satisfies Place,
      },
      moved(
        `${group}/recurring-expenses/new`,
        'Add an expense',
        '/expenses/new',
      ),
      {
        path: `${group}/recurring-expenses/:recurringId/edit`,
        lazy: lazyPage(
          () => import('@/recurring/EditRecurringPage'),
          ({ EditRecurringPage }) => <EditRecurringPage />,
        ),
        handle: {
          title: 'Edit recurring expense',
          up: `${group}/recurring-expenses/:recurringId`,
          task: true,
          barTitle: (_, name) => `Edit ${name}`,
        } satisfies Place,
      },
    ],
  },
]

const pages: RouteObject[] = [
  // Linked, and works without signing in.
  {
    path: '/unsubscribe',
    lazy: lazyOpenPage(
      () => import('@/pages/UnsubscribePage'),
      ({ UnsubscribePage }) => <UnsubscribePage />,
    ),
  },
  {
    element: <RequireAuth />,
    children: [
      { path: '/auth/callback', element: <Callback /> },
      {
        lazy: lazyPage(
          () => import('./SignedIn'),
          ({ SignedIn }) => <SignedIn />,
        ),
        // Inside the layout, so that the top bar stays.
        children: [{ errorElement: <CrashPage />, children: inLayout }],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
]

export const routes: RouteObject[] = [
  { errorElement: <CrashScreen />, children: pages },
]
