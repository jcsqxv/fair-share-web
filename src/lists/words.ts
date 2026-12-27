/** Whether each word of a search is somewhere in the texts, in any case. */
export function hasWords(query: string, ...texts: (string | null)[]): boolean {
  const all = texts.join(' ').toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => all.includes(word))
}

/** What a search or filter leaves, such as "3 groups match". */
export function describeFound(
  count: number,
  [one, many]: readonly [string, string],
  query: string,
): string {
  if (count === 0) return `No ${many} match${query && ` “${query}”`}`
  return count === 1 ? `1 ${one} matches` : `${count} ${many} match`
}

/** Lists that arrive all at once are searched from this many on. */
export const LONG = 8
