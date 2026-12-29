import { useEffect, useRef, useState } from 'react'

export type Words = {
  text: string
  /** Of the expense, as it was when the person last looked at it. */
  version: number
}

export type Drafts = ReturnType<typeof useDrafts>

/**
 * What is being written about an expense, by what it's about. They're kept
 * together, as one question covers them all when the page is left.
 */
export function useDrafts() {
  const [drafts, setDrafts] = useState<Readonly<Record<string, Words>>>({})
  return {
    get: (about: string): Words | undefined => drafts[about],
    set: (about: string, words: Words | undefined) =>
      setDrafts((all) => {
        const others = Object.entries(all).filter(([one]) => one !== about)
        return Object.fromEntries(words ? [...others, [about, words]] : others)
      }),
    isChanged: Object.values(drafts).some(({ text }) => text.trim()),
  }
}

/** For the button that opens a form: it gets the focus back from it. */
export function useFocusAfter(isOpen: boolean) {
  const button = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !isOpen) button.current?.focus()
    wasOpen.current = isOpen
  }, [isOpen])
  return button
}
