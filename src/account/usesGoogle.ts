import type { components } from '@/api/schema'

type Account = Pick<components['schemas']['UserDetailDTO'], 'linkedProviders'>

const isGoogle = (name: string) => name.toLowerCase() === 'google'

/** Whether someone signs in with Google, maybe besides a password. */
export const usesGoogle = ({ linkedProviders }: Account) =>
  linkedProviders.some(isGoogle)

/** Whether someone signs in with Google, and has no password with us. */
export const isGoogleOnly = ({ linkedProviders }: Account) =>
  linkedProviders.length > 0 && linkedProviders.every(isGoogle)
