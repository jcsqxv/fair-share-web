/**
 * Whether a page opens for everyone, without finding out who they are. Nothing
 * there waits for Keycloak.
 */
export const isOpenToAll = (pathname: string) =>
  /^\/(privacy|terms)\/?$/.test(pathname)
