import { useState } from 'react'

/**
 * Keeps what a list last showed when a search or filter fails, instead of
 * taking it away.
 */
export function useKept<Data>(data: Data | undefined): Data | undefined {
  const [kept, setKept] = useState(data)
  if (data !== undefined && data !== kept) setKept(data)
  return data ?? kept
}
