import { addTransitionType, startTransition } from 'react'
import { matchPath, type createBrowserRouter } from 'react-router'

import type { Place } from './place'

type Router = ReturnType<typeof createBrowserRouter>
type RouterState = Router['state']

/**
 * How one page makes way for the next, for `ViewTransition` to pick a class by.
 * `narrow` and `widen` are for the balance block, which two tabs share.
 */
export type Movement =
  'in' | 'back' | 'up' | 'down' | 'tab' | 'narrow' | 'widen'

const placeOf = ({ matches }: Pick<RouterState, 'matches'>) =>
  (matches.at(-1)?.route.handle ?? { title: '' }) as Place

const pathOf = ({ location }: Pick<RouterState, 'location'>) =>
  location.pathname.replace(/\/$/, '') || '/'

/** Nothing for the same page with another filter, whose rows move instead. */
export function movementOf(
  from: Pick<RouterState, 'location' | 'matches'>,
  to: Pick<RouterState, 'location' | 'matches' | 'historyAction'>,
  isWide: boolean,
): Movement[] {
  const [before, now] = [pathOf(from), pathOf(to)]
  if (before === now) return []
  const [old, next] = [placeOf(from), placeOf(to)]
  // The first step has the shortest address.
  if (old.isTour && next.isTour) return [now < before ? 'back' : 'in']
  if (next.task) return ['up']
  if (old.task) return ['down']

  const groupOf = (path: string) => matchPath('/groups/:id/*', path)?.params.id
  if (old.isTab && next.isTab && groupOf(before) === groupOf(now)) {
    const isHome = (path: string) => path === `/groups/${groupOf(path)}`
    if (isHome(now)) return ['tab', 'narrow']
    return isHome(before) ? ['tab', 'widen'] : ['tab']
  }
  // On a wide screen these are one page, a list beside what it shows.
  const wholeOf = (place: Place) => place.partOf?.title ?? place.title
  if (isWide && (old.partOf ?? next.partOf) && wholeOf(old) === wholeOf(next))
    return ['tab']

  const [was, is] = [depthOf(before), depthOf(now)]
  if (was === is) return [to.historyAction === 'POP' ? 'back' : 'in']
  return [is > was ? 'in' : 'back']
}

const depthOf = (path: string) => path.split('/').filter(Boolean).length

/** Tells React how pages move whenever the router opens another one. */
export function withMovement(router: Router): Router {
  const subscribe = router.subscribe.bind(router)
  let hasMoved = false
  window.addEventListener(
    'popstate',
    (event) => {
      // Such as swiping back in Safari, which already showed the movement.
      hasMoved = event.hasUAVisualTransition
    },
    { capture: true },
  )
  router.subscribe = (listener) => {
    let from = router.state
    let late: (() => void) | undefined
    const unsubscribe = subscribe((state, options) => {
      // They have to arrive in order.
      late?.()
      const isWide = window.matchMedia('(min-width: 48rem)').matches
      const movement = movementOf(from, state, isWide)
      from = state
      const isBack = state.historyAction === 'POP' && movement.length > 0
      if (isBack && hasMoved) {
        listener(state, options)
        return
      }
      const move = () => {
        clearTimeout(timer)
        late = undefined
        startTransition(() => {
          for (const type of movement) addTransitionType(type)
          listener(state, options)
        })
      }
      let timer: ReturnType<typeof setTimeout> | undefined
      if (isBack) {
        // During the browser's event for going back, React moves nothing.
        late = move
        timer = setTimeout(move)
      } else {
        move()
      }
    })
    return () => {
      late?.()
      unsubscribe()
    }
  }
  return router
}

/** Which class to use for which movement. Any other changes at once. */
export const moves = (classes: Partial<Record<Movement, string>>) => ({
  ...classes,
  default: 'none',
})

/** For rows, which only move when the page around them stays. */
export const whenPageStays = (name: string) => ({
  in: 'none',
  back: 'none',
  up: 'none',
  down: 'none',
  tab: 'none',
  default: name,
})
