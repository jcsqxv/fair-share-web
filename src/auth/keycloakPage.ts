import { rememberDestination } from './destination'
import { userManager } from './session'

/** What someone can change on a page of Keycloak's, by its own names. */
export type KeycloakAction = 'UPDATE_EMAIL' | 'UPDATE_PASSWORD'

type Outcome = { action: KeycloakAction; status: string }

/** In the tab's storage while a new email may still be on its way. */
export const WAITING = 'emailMayChange'

// Only for the page that opens next, so not in the address or the history.
let outcome: Outcome | undefined

/** Leaves for Keycloak's page, which leads back to `returnTo`. */
export async function openKeycloakPage(
  action: KeycloakAction,
  returnTo: string,
): Promise<void> {
  if (action === 'UPDATE_EMAIL') sessionStorage.setItem(WAITING, 'yes')
  // For when it comes back without what was sent along.
  rememberDestination(returnTo)
  await userManager.signinRedirect({
    state: { returnTo, action },
    extraQueryParams: { kc_action: action },
  })
}

/** Keeps how it went, from the address that Keycloak led back to. */
export function keepOutcome(state: unknown, search: string) {
  const status = new URLSearchParams(search).get('kc_action_status')
  const action =
    typeof state === 'object' && state !== null && 'action' in state
      ? state.action
      : undefined
  outcome =
    status && (action === 'UPDATE_EMAIL' || action === 'UPDATE_PASSWORD')
      ? { action, status }
      : undefined
  // It's settled, and the tokens that came with it already say so.
  if (outcome?.action === 'UPDATE_EMAIL') sessionStorage.removeItem(WAITING)
}

/** How it went. Nothing for someone who didn't come from there. */
export const getOutcome = () => outcome

/** The same, once. */
export function takeOutcome(): Outcome | undefined {
  const taken = outcome
  outcome = undefined
  return taken
}
