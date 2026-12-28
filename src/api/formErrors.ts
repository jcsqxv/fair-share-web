import { ApiError } from './errors'

type FormErrors<Field extends string> = {
  /** What to show next to each field. */
  fields: Partial<Record<Field, string>>
  /** What belongs to no field on the form, to show above it. */
  general: string[]
}

/**
 * Sorts a failed save into messages for the form's own fields and the rest.
 * Not every `field` the API names is one: some hold a limit or a group's id.
 */
export function formErrors<Field extends string>(
  error: Error | null,
  names: readonly Field[],
): FormErrors<Field> {
  const result: FormErrors<Field> = { fields: {}, general: [] }
  if (!error) return result
  if (!(error instanceof ApiError)) {
    result.general.push('Couldn’t reach FairShare. Check your connection.')
    return result
  }
  if (error.code !== 'VALIDATION_ERROR' || error.details.length === 0) {
    result.general.push(error.message)
    return result
  }

  for (const { field, message } of error.details) {
    const name = names.find((known) => known === field)
    if (name) result.fields[name] ??= message
    else result.general.push(field ? `${field}: ${message}` : message)
  }
  return result
}
