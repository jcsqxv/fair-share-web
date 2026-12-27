export type Details = { name: string; description: string }

/** What is wrong with a group's name and description, by field. */
export function checkDetails({
  name,
  description,
}: Details): Partial<Record<keyof Details, string>> {
  return {
    ...(!name.trim()
      ? { name: 'Give the group a name' }
      : name.trim().length > 80 && { name: 'Use at most 80 characters' }),
    ...(description.trim().length > 300 && {
      description: 'Use at most 300 characters',
    }),
  }
}
