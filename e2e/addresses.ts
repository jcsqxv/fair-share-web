// A port of its own, so that a dev server can stay up.
export const appUrl = 'http://localhost:3100'

export const mockEnv = {
  VITE_API_URL: 'http://api.test',
  VITE_OIDC_AUTHORITY: 'http://keycloak.test/realms/fairshare-dev',
  VITE_OIDC_CLIENT_ID: 'fairshare-api',
}
