import type { components } from '@/api/schema'

/** Whether someone signs in with Google, and has no password with us. */
export const isGoogleOnly = ({
  linkedProviders,
}: Pick<components['schemas']['UserDetailDTO'], 'linkedProviders'>) =>
  linkedProviders.length > 0 &&
  linkedProviders.every((name) => name.toLowerCase() === 'google')
