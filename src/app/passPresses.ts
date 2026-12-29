const isMoving = () => {
  try {
    return document.documentElement.matches(':active-view-transition')
  } catch {
    // The browser doesn't know the word, so it doesn't move pages either.
    return false
  }
}

/** Ends the movement at once, on the page it was leading to. */
function finish() {
  for (const animation of document.getAnimations()) {
    const { effect } = animation
    if (
      effect instanceof KeyframeEffect &&
      effect.pseudoElement?.startsWith('::view-transition')
    ) {
      animation.finish()
    }
  }
}

/**
 * While a page moves, browsers show pictures of it, and a press lands on none
 * of its links and buttons. This ends the movement and passes the press on to
 * what is there.
 */
export function passPresses() {
  let isLost = false
  window.addEventListener(
    'pointerdown',
    () => {
      isLost = isMoving()
      if (isLost) finish()
    },
    { capture: true },
  )
  window.addEventListener(
    'click',
    (event) => {
      if (!isLost || !event.isTrusted) return
      isLost = false
      // The edge of a sidebar did get it, and may have left the pointer since.
      const { target } = event
      if (target instanceof Element && target.closest('[role=separator]'))
        return
      event.preventDefault()
      event.stopPropagation()
      passOn(event)
    },
    { capture: true },
  )
}

function passOn(event: MouseEvent) {
  if (isMoving()) {
    finish()
    requestAnimationFrame(() => passOn(event))
    return
  }
  const { clientX, clientY, ctrlKey, metaKey, shiftKey, altKey } = event
  const target = document.elementFromPoint(clientX, clientY)
  target
    ?.closest<HTMLElement>('a, button, input, select, textarea')
    ?.focus({ preventScroll: true })
  target?.dispatchEvent(
    new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX,
      clientY,
      ctrlKey,
      metaKey,
      shiftKey,
      altKey,
    }),
  )
}
