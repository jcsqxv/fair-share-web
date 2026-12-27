export const tabs = [
  { path: '', label: 'Expenses' },
  { path: '/balances', label: 'Balances' },
  { path: '/settlements', label: 'Settlements' },
  { path: '/recurring-expenses', label: 'Recurring' },
  { path: '/members', label: 'Members' },
  { path: '/activity', label: 'Activity', adminOnly: true },
  { path: '/settings', label: 'Settings', adminOnly: true },
]

/** The tab at an address, or the page before a deeper one, in words. */
export function tabLabel(address: string, group: string): string {
  return tabs.find((tab) => group + tab.path === address)?.label ?? 'the page'
}
