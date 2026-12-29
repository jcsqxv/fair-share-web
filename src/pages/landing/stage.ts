/** The last state: the fifth screen, with the payment arrived. */
const LAST = 5
/** How much of the window's height one step takes. */
const STEP = 0.86
/** Before anyone has stopped doing something. */
const IDLE = 2200

const nextLabels = [
  'See how it works',
  'Next: add what each person paid',
  'Next: see who owes whom',
  'Next: pay each other back',
  'Next: Kofi’s payment arrives',
  'Next: your money and your privacy',
]

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const soft = (x: number) => x * x * (3 - 2 * x)

/** Where the page is: at a state of the story, or so far into what follows. */
type Place = { state: number } | { after: number }

function findAll<T extends Element = HTMLElement>(
  within: Element,
  selector: string,
): T[] {
  return [...within.querySelectorAll<T>(selector)]
}

/** Makes the landing page move. Returns how to stop. */
export function runStage(root: HTMLElement): () => void {
  const find = <T extends Element = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!
  const bar = find('header')
  const story = find('.lp-story')
  const stage = find('.lp-stage')
  const after = find('.lp-after')
  const way = find('.lp-way')
  const pips = findAll(way, 'i')
  const label = find('.lp-label')
  const panels = findAll(stage, '.lp-panel')
  const parts = panels.map((panel) => ({
    panel,
    text: panel.querySelector<HTMLElement>('.lp-text')!,
    words: panel.querySelector<HTMLElement>('.lp-text > div')!,
    picture: panel.querySelector<HTMLElement>('.lp-picture')!,
    backdrop: panel.querySelector<HTMLElement>('.lp-backdrop'),
    tiles: findAll(panel, '[data-tile]').map((element) => ({
      element,
      words: element.querySelector<HTMLElement>('[data-words]')!,
      count: element.querySelector<HTMLElement>('[data-count]'),
      shape: element.querySelector<SVGElement>(':scope > svg'),
      wait: 0,
    })),
  }))
  const pay = parts[4]!
  const was = find('.lp-was')
  const now = find('.lp-now')
  const tick = find<SVGElement>('[data-tick]')
  const before = find('[data-before]')
  const owed = pay.tiles[0]!.count!

  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const big = window.matchMedia('(min-width: 900px) and (min-height: 620px)')
  const stopping = new AbortController()
  const { signal } = stopping
  const timers = new Set<number>()
  const later = (run: () => void, after: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id)
      run()
    }, after)
    timers.add(id)
    return id
  }

  let isStaged = false
  let at = 0
  let speed = 0
  let shownState = -1
  let frame = 0
  let last = 0
  let place: Place = { state: 0 }

  const barHeight = () => bar.offsetHeight
  const pageTop = (element: Element) =>
    element.getBoundingClientRect().top + window.scrollY - barHeight()
  const stepTop = (state: number) =>
    pageTop(story) + state * STEP * window.innerHeight
  const goTo = (top: number, isSmooth = !still.matches) =>
    window.scrollTo({ top, behavior: isSmooth ? 'smooth' : 'instant' })

  /** The state to show for how far the page is: near a whole step, mostly. */
  function aim() {
    const x = Math.min(
      LAST,
      Math.max(
        0,
        (window.scrollY - pageTop(story)) / (STEP * window.innerHeight),
      ),
    )
    const nearest = Math.round(x)
    const off = x - nearest
    return nearest + Math.sign(off) * (2 * off) ** 2 * 0.07
  }

  function draw() {
    parts.forEach((part, i) => {
      const enter = clamp(at - i + 1)
      const leave = i === 4 ? 0 : clamp(at - i)
      const isSeen = enter > 0 && leave < 1
      part.panel.toggleAttribute('data-parked', !isSeen)
      if (!isSeen) return
      const textIn = i ? soft(clamp((enter - 0.42) / 0.58)) : 1
      const textOut = soft(clamp(leave / 0.5))
      part.text.style.opacity = String(textIn * (1 - textOut))
      part.text.style.transform = `translateY(${(1 - textIn) * 56 - textOut * 56}px)`
      if (part.backdrop)
        part.backdrop.style.clipPath = `inset(${(1 - soft(clamp(enter / 0.62))) * 100}% 0 0 0)`
      part.picture.style.transform =
        i === 3 ? '' : `translateY(${-soft(leave) * 5}%)`
      for (const tile of part.tiles) {
        const grown = soft(clamp((enter - 0.04 - tile.wait) / 0.5))
        tile.element.style.clipPath =
          grown < 1 ? `inset(${(1 - grown) * 100}% 0 0 0)` : ''
        if (tile.shape) tile.shape.style.scale = String(0.6 + 0.4 * grown)
        if (tile.count && i !== 4)
          tile.count.textContent = String(
            Math.round(Number(tile.count.dataset.to) * grown),
          )
      }
    })
    // The payment arrives: Kofi's block turns over.
    const arriving = clamp(at - 4)
    const away = soft(clamp(arriving / 0.5))
    const back = soft(clamp((arriving - 0.4) / 0.6))
    was.style.transform = `perspective(1400px) rotateX(${away * 88}deg)`
    was.style.opacity = away < 1 ? '1' : '0'
    now.style.transform = `perspective(1400px) rotateX(${(back - 1) * 88}deg)`
    now.style.opacity = back > 0 ? '1' : '0'
    tick.style.clipPath = `inset(0 ${(1 - clamp((arriving - 0.72) / 0.28)) * 100}% 0 0)`
    before.style.visibility = 'visible'
    before.style.opacity = String(1 - clamp(arriving * 2))
    owed.textContent = String(Math.round(150 - 60 * soft(arriving)))

    const state = Math.round(clamp(at / LAST) * LAST)
    if (state === shownState) return
    const isFirst = shownState < 0
    shownState = state
    const part = Math.min(state, 4)
    pips.forEach((pip, i) => pip.toggleAttribute('data-on', i === part))
    way
      .querySelector('[role="img"]')!
      .setAttribute('aria-label', `Part ${part + 1} of 5`)
    if (isFirst) label.textContent = nextLabels[state]!
    else {
      label.style.opacity = '0'
      later(() => {
        label.textContent = nextLabels[shownState]!
        label.style.opacity = ''
      }, 180)
    }
  }

  /** A soft spring, so that a picture is never halfway for long. */
  function move(time: number) {
    const passed = Math.min(0.034, Math.max(0, time - last) / 1000)
    last = time
    const stiffness = 6.2
    const to = aim()
    for (let i = 0; i < 2; i++) {
      speed +=
        (((to - at) * stiffness ** 2 - 2 * stiffness * speed) * passed) / 2
      at += (speed * passed) / 2
    }
    const isThere = Math.abs(to - at) < 0.0006 && Math.abs(speed) < 0.002
    if (isThere) {
      at = to
      speed = 0
    }
    draw()
    frame = isThere ? 0 : requestAnimationFrame(move)
  }
  const wake = () => {
    if (!isStaged || frame) return
    last = performance.now()
    frame = requestAnimationFrame(move)
  }
  /** Shows where the page is, without moving there. */
  const settle = () => {
    const to = aim()
    // At the top the first picture grows in.
    at = to < 0.5 ? -1 : to
    speed = 0
    shownState = -1
    draw()
    wake()
  }

  /** Takes away what moving has put on the elements. */
  function rest() {
    cancelAnimationFrame(frame)
    frame = 0
    for (const { panel, text, picture, backdrop, tiles } of parts) {
      panel.removeAttribute('data-parked')
      for (const element of [text, picture, backdrop])
        element?.removeAttribute('style')
      for (const { element, shape, count } of tiles) {
        element.style.clipPath = ''
        if (shape) shape.style.scale = ''
        if (count) count.textContent = count.dataset.to!
      }
    }
    for (const element of [was, now, tick, before])
      element.removeAttribute('style')
  }

  /** Whether everything fits where the screens share one place. */
  function fits() {
    // The words stay clear of the arrow below them.
    const room = way.offsetHeight + parseFloat(getComputedStyle(way).bottom)
    stage.style.setProperty('--way', `${room + 16}px`)
    return parts.every(
      ({ words, tiles }) =>
        words.offsetHeight + room + 32 <= stage.clientHeight &&
        tiles.every(
          (tile) =>
            tile.words.offsetHeight <= tile.element.clientHeight + 1 &&
            tile.element.scrollWidth <= tile.element.clientWidth + 1,
        ),
    )
  }

  /** The order in which the blocks of a picture grow: the lower ones first. */
  function order() {
    for (const { picture, tiles } of parts) {
      const around = picture.getBoundingClientRect()
      for (const tile of tiles) {
        const box = tile.element.getBoundingClientRect()
        tile.wait = Math.min(
          0.46,
          0.5 * (1 - (box.bottom - around.top) / around.height) +
            (0.12 * (box.left - around.left)) / around.width,
        )
      }
    }
  }

  let watching: IntersectionObserver | undefined

  /** Chooses how the page moves, if at all, and says whether that changed. */
  function arrange() {
    const previous = root.dataset.mode
    rest()
    root.style.setProperty('--bar', `${barHeight()}px`)
    isStaged = false
    if (big.matches && !still.matches) {
      root.dataset.mode = 'staged'
      isStaged = fits()
    }
    if (isStaged) {
      order()
      settle()
    } else if (still.matches) delete root.dataset.mode
    else root.dataset.mode = 'flow'
    const isNew = previous !== root.dataset.mode
    if (isNew) {
      watching?.disconnect()
      watching = undefined
      if (root.dataset.mode === 'flow') watch()
    }
    return isNew
  }

  function watch() {
    // Without it, everything counts as seen.
    if (!window.IntersectionObserver) {
      for (const panel of panels) {
        panel.setAttribute('data-seen', '')
        panel.setAttribute('data-paid', '')
      }
      return
    }
    watching = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting || target.hasAttribute('data-seen')) continue
          target.setAttribute('data-seen', '')
          if (target === pay.panel)
            later(() => target.setAttribute('data-paid', ''), 2600)
        }
      },
      { rootMargin: '0px 0px -20% 0px' },
    )
    for (const panel of panels) watching.observe(panel)
  }

  function remember() {
    const past = window.scrollY - pageTop(after)
    if (past >= -1) place = { after: past }
    else if (isStaged) place = { state: Math.round(aim()) }
    else {
      const passed = panels.filter(
        (panel) => pageTop(panel) <= window.scrollY + 1,
      )
      place = { state: Math.max(0, passed.length - 1) }
    }
  }

  /** Back to the same part, after the window changed. */
  function keep({ wasStaged }: { wasStaged: boolean }) {
    // A phone resizes while scrolling, as its bars come and go.
    if (!wasStaged && !isStaged) return
    if ('after' in place) goTo(pageTop(after) + place.after, false)
    else if (isStaged) {
      goTo(stepTop(place.state), false)
      settle()
    } else if (place.state > 0)
      goTo(pageTop(panels[Math.min(place.state, 4)]!), false)
  }

  // Finding words, a screen reader and an anchor all scroll a parked screen
  // into view. Go to its step instead.
  stage.addEventListener(
    'scroll',
    () => {
      if (!isStaged || (!stage.scrollTop && !stage.scrollLeft)) return
      const frameBox = stage.getBoundingClientRect()
      let wanted = -1
      let most = 0
      panels.forEach((panel, i) => {
        if (!panel.hasAttribute('data-parked')) return
        const box = panel.getBoundingClientRect()
        const seen =
          Math.min(box.bottom, frameBox.bottom) -
          Math.max(box.top, frameBox.top)
        if (seen > most) {
          most = seen
          wanted = i
        }
      })
      stage.scrollTop = 0
      stage.scrollLeft = 0
      if (wanted < 0) return
      goTo(stepTop(wanted), false)
      settle()
    },
    { signal },
  )

  find('.lp-way button').addEventListener(
    'click',
    () => {
      const next = Math.floor(aim() + 0.55) + 1
      if (next <= LAST) goTo(stepTop(next))
      else {
        // The button is about to scroll away.
        after.focus({ preventScroll: true })
        goTo(pageTop(after))
      }
    },
    { signal },
  )
  find('.lp-cue').addEventListener('click', () => goTo(pageTop(panels[1]!)), {
    signal,
  })

  // Shapes turn once when nothing has happened for a while, and when pointed
  // at.
  const paths = findAll<SVGElement>(root, '[data-turns] svg path')
  const busy = new WeakSet<SVGElement>()
  const turns = new WeakMap<SVGElement, number>()
  function turn(path: SVGElement) {
    if (still.matches || busy.has(path)) return
    busy.add(path)
    // A circle would look the same turned, so it draws a breath.
    const isRound = path.getAttribute('d')!.startsWith('M50 0')
    if (isRound) {
      path.style.scale = '0.78'
      later(() => (path.style.scale = '1'), 950)
    } else {
      const to = (turns.get(path) ?? 0) + 90
      turns.set(path, to)
      path.style.rotate = `${to}deg`
    }
    later(() => busy.delete(path), isRound ? 1900 : 1700)
  }
  const isInSight = (path: SVGElement) => {
    const panel = path.closest<HTMLElement>('.lp-panel')
    if (isStaged && panel && panel !== panels[Math.min(4, Math.round(at))])
      return false
    if (path.closest('.lp-was') && at > 4.5) return false
    const box = path.getBoundingClientRect()
    return box.bottom > 80 && box.top < window.innerHeight - 40
  }
  const arrows = findAll(root, '.lp-arrow')
  let waiting: number[] = []
  function stir() {
    for (const id of waiting) {
      clearTimeout(id)
      timers.delete(id)
    }
    for (const arrow of arrows) arrow.removeAttribute('data-nudge')
    waiting = [
      later(() => {
        if (document.hidden || still.matches) return
        paths
          .filter(isInSight)
          .slice(0, 4)
          .forEach((path, i) => waiting.push(later(() => turn(path), i * 850)))
        for (const arrow of arrows) arrow.setAttribute('data-nudge', '')
      }, IDLE),
    ]
  }
  for (const type of ['scroll', 'pointermove', 'pointerdown', 'keydown'])
    window.addEventListener(type, stir, { passive: true, signal })
  for (const block of findAll(root, '[data-turns]'))
    block.addEventListener(
      'pointerenter',
      (event) => {
        const path = block.querySelector<SVGElement>('svg path')
        if (path && (event as PointerEvent).pointerType === 'mouse') turn(path)
      },
      { signal },
    )

  window.addEventListener(
    'scroll',
    () => {
      remember()
      wake()
    },
    { passive: true, signal },
  )
  const again = () => {
    const wasStaged = isStaged
    arrange()
    keep({ wasStaged })
  }
  window.addEventListener('resize', again, { signal })
  still.addEventListener('change', again, { signal })
  // Larger text, or a notice, may no longer fit.
  let measuring = 0
  const measure = () => {
    measuring = 0
    if (!big.matches || still.matches) return
    const wasStaged = isStaged
    // Measured while staged, so as it is where that already is.
    if (wasStaged && fits()) return
    if (arrange()) keep({ wasStaged })
  }
  // In a frame of its own, as measuring changes what is being watched.
  const sizes =
    window.ResizeObserver &&
    new ResizeObserver(() => {
      measuring ||= requestAnimationFrame(measure)
    })
  for (const { words } of parts) sizes?.observe(words)

  arrange()
  // The browser may have put the page back where it was in the meantime.
  frame ||= requestAnimationFrame((time) => {
    remember()
    last = time
    if (isStaged) settle()
    else frame = 0
  })
  stir()

  return () => {
    stopping.abort()
    sizes?.disconnect()
    cancelAnimationFrame(measuring)
    watching?.disconnect()
    for (const id of timers) clearTimeout(id)
    rest()
    delete root.dataset.mode
  }
}
