import type { ReactNode } from 'react'
import {
  createPath,
  matchRoutes,
  type createBrowserRouter,
  type LazyRouteFunction,
  type RouteObject,
} from 'react-router'

import { userManager } from '@/auth/session'

type Router = ReturnType<typeof createBrowserRouter>

/** A page whose code didn't arrive, after loading again didn't help. */
export class MissingPage extends Error {}

/** The same as in index.html, which looks after the app's first files. */
const RELOADED = 'reloaded'

let router: Router | undefined
const missing = new WeakSet<Error>()
const loaders = new WeakMap<object, () => Promise<unknown>>()
let settled = () => Promise.resolve()

/** Says what has to be over before the app may load again by itself. */
export function loadAfreshOnlyAfter(wait: () => Promise<void>) {
  settled = wait
}

// Vite says so when a file can't be had, then passes the same error on.
window.addEventListener('vite:preloadError', (event) => {
  missing.add(event.payload)
})

/**
 * A route's page behind sign-in, whose code is fetched when it is first opened.
 * Signed out, the sign-in screen shows in its place and nothing is fetched.
 * Signing in leaves for Keycloak, so the app starts again afterwards.
 */
export function lazyPage<Module>(
  load: () => Promise<Module>,
  element: (module: Module) => ReactNode,
): LazyRouteFunction<RouteObject> {
  const page = lazyOpenPage(load, element)
  const lazy = async () =>
    (await userManager.getUser()) ? page() : { element: null }
  loaders.set(lazy, load)
  return lazy
}

/** The same, for a page that works without signing in. */
export function lazyOpenPage<Module>(
  load: () => Promise<Module>,
  element: (module: Module) => ReactNode,
): LazyRouteFunction<RouteObject> {
  const lazy = async () => {
    try {
      return { element: element(await load()) }
    } catch (error) {
      if (!(error instanceof Error && missing.has(error))) throw error
      // Never settles, so that nothing else shows while the browser loads.
      if (await loadAfresh()) return new Promise<never>(() => undefined)
      throw new MissingPage(error.message, { cause: error })
    }
  }
  loaders.set(lazy, load)
  return lazy
}

/** Whether someone is waiting for a page. */
const isAwaited = () =>
  router !== undefined &&
  (!router.state.initialized || router.state.navigation.state !== 'idle')

/**
 * Loads the app again, at the page that was on its way, as a release may have
 * replaced its files. Once only, or it could go round in circles.
 */
async function loadAfresh(): Promise<boolean> {
  if (!isAwaited()) return false
  await settled()
  if (!isAwaited()) return false
  try {
    if (sessionStorage.getItem(RELOADED)) return false
    sessionStorage.setItem(RELOADED, 'yes')
  } catch {
    return false
  }
  // A form with changes gets the browser's own question first.
  const to = router!.state.navigation.location
  if (to) window.location.assign(createPath(to))
  else window.location.reload()
  return true
}

/** Fetches a page's code once its link is pointed at, touched or focused. */
function loadAhead(routes: RouteObject[], { target }: Event) {
  const link = target instanceof Element && target.closest('a[href]')
  if (!(link instanceof HTMLAnchorElement)) return
  if (link.origin !== window.location.origin || link.target) return
  for (const { route } of matchRoutes(routes, link.pathname) ?? []) {
    const load = route.lazy && loaders.get(route.lazy)
    // Nobody asked for this page yet, so there is nothing to say.
    void load?.().catch(() => undefined)
  }
}

/**
 * Looks after the router's pages. Resolves once the first one has its code, so
 * that what is on screen can stay until then.
 */
export function watchPages(
  watched: Router,
  routes: RouteObject[],
): Promise<void> {
  router = watched
  for (const type of ['pointerover', 'focusin', 'touchstart']) {
    document.addEventListener(type, (event) => loadAhead(routes, event), {
      passive: true,
    })
  }
  return new Promise((resolve) => {
    const settle = () => {
      if (!watched.state.initialized) return false
      // Only now is it known that loading again would be worth another try.
      if (!watched.state.errors) window.dispatchEvent(new Event('pageready'))
      resolve()
      return true
    }
    if (settle()) return
    const unsubscribe = watched.subscribe(() => {
      if (settle()) unsubscribe()
    })
  })
}
