function required(name: string): string {
  const value: unknown = import.meta.env[name]
  if (typeof value !== 'string' || value === '') {
    throw new Error(`${name} is not set. See .env.development.`)
  }
  return value.replace(/\/+$/, '')
}

export const env = {
  apiUrl: required('VITE_API_URL'),
  oidcAuthority: required('VITE_OIDC_AUTHORITY'),
  oidcClientId: required('VITE_OIDC_CLIENT_ID'),
}
