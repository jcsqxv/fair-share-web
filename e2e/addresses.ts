// A port of its own, so that a dev server can stay up.
export const appUrl = 'http://localhost:3100'

export const mockEnv = {
  VITE_API_URL: 'http://api.test',
  VITE_OIDC_AUTHORITY: 'http://keycloak.test/realms/fairshare-dev',
  VITE_OIDC_CLIENT_ID: 'fairshare-api',
}

/** The commit that the tested app says it was built from. */
export const commit = '0123456789abcdef0123456789abcdef01234567'
