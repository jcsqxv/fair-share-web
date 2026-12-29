import { sections } from '../../src/account/sections'
import {
  ama,
  balancesOf,
  debt,
  groceries,
  group,
  kofi,
  objection,
  pageOf,
  recurring,
  settlement,
  taxi,
  withObjections,
} from '../../src/test/data'
import { comments, type FakeApi } from './fixtures'
import { refused, twice } from './longLists'

export const g = `/groups/${group.id}`

/** Every page, by its address. */
export const pages = {
  Home: '/',
  'The tour': '/tour',
  'The tour, an expense': '/tour/2',
  'The tour, balances': '/tour/3',
  'The tour, a payment': '/tour/4',
  'New group': '/groups/new',
  'Join a group': '/join',
  'An invite': '/join/aB3_x-9',
  Notifications: '/notifications',
  'Read notifications': '/notifications?show=read',
  Account: '/account',
  ...Object.fromEntries(
    sections.map(({ id, title }) => [`Account, ${title}`, `/account/${id}`]),
  ),
  'A group': g,
  Balances: `${g}/balances`,
  'How it was worked out': `${g}/balances/worked-out`,
  People: `${g}/people`,
  Settings: `${g}/settings`,
  Activity: `${g}/activity`,
  'An expense': `${g}/expenses/${groceries.id}`,
  'An expense on hold': `${g}/expenses/${taxi.id}`,
  'Editing one on hold': `${g}/expenses/${taxi.id}/edit`,
  'Add an expense': `${g}/expenses/new`,
  'Edit an expense': `${g}/expenses/${groceries.id}/edit`,
  'A payment': `${g}/settlements/${settlement.id}`,
  'A payment sent twice': `${g}/settlements/${twice.id}`,
  'New proof': `${g}/settlements/${refused.id}/proof`,
  'Settle up': `${g}/settle`,
  'Paying someone': `${g}/settle?to=${kofi.userId}`,
  'A recurring expense': `${g}/recurring-expenses/${recurring.id}`,
  'Edit a recurring expense': `${g}/recurring-expenses/${recurring.id}/edit`,
  Unsubscribed: '/unsubscribe?token=token',
  'Privacy policy': '/privacy',
  Terms: '/terms',
  'Not found': '/nowhere',
}

/** Someone to pay, for the pages about paying. */
export function setUp(api: FakeApi) {
  api.set({
    [`GET ${g}/settlements/${twice.id}`]: twice,
    [`GET ${g}/settlements/${refused.id}`]: refused,
    [`GET ${g}/settlements/${twice.id}/comments`]: pageOf(comments),
    [`GET ${g}/balances`]: balancesOf([debt(ama, kofi, 6240)]),
    [`GET ${g}/expenses/${taxi.id}`]: withObjections(
      taxi,
      objection(ama, 'I walked home that evening.', {
        status: 'ANSWERED',
        answer: 'You got out at the junction, remember?',
        answeredBy: { id: kofi.userId, displayName: kofi.displayName },
        canInsist: true,
      }),
    ),
  })
}
