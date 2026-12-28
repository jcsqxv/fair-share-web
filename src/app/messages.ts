import { createContext, useContext } from 'react'

export type Telling = {
  /**
   * Takes it back, which the message then offers. It may fail, and has to
   * leave the page showing what is really saved.
   */
  undo?: () => unknown
  /**
   * Sends what can't be taken back later on. It waits for as long as the
   * message offers Undo, or until the person leaves the page.
   */
  send?: () => void
  /** The id of what is new, so that its row can light up. */
  about?: string
  /** For when the button that was pressed goes away. */
  takesFocus?: boolean
  /** Something went wrong. It stays until it's closed. */
  isProblem?: boolean
  /** What failed, for the reference to it. */
  error?: unknown
}

export type Tell = (text: string, telling?: Telling) => void

type Messages = { tell: Tell; about: string | undefined }

export const MessagesContext = createContext<Messages | undefined>(undefined)

function useMessages(): Messages {
  const messages = useContext(MessagesContext)
  if (!messages) throw new Error('Messages need a MessageProvider')
  return messages
}

/** Says shortly what came of an action, at the bottom of the page. */
export const useTell = () => useMessages().tell

/** The id of what the message is about, if it's something new. */
export const useIsNew = (id: string) => useMessages().about === id
