export const sections = [
  { id: 'appearance', title: 'Appearance' },
  { id: 'profile', title: 'Profile' },
  { id: 'getting-paid', title: 'Getting paid' },
  { id: 'colours', title: 'Colours' },
  { id: 'emails', title: 'Emails' },
  { id: 'delete', title: 'Delete your account' },
] as const

export type SectionId = (typeof sections)[number]['id']
