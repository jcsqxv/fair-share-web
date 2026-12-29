import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import type { Comment } from './useComments'

/** How many there are, such as "2 comments". Nothing for none. */
export const countComments = (count: number) =>
  count === 0 ? '' : `${count} ${count === 1 ? 'comment' : 'comments'}`

/** What is left of a deleted one. `name` is "you" for the person's own. */
export function describeDeleted(
  deletion: NonNullable<Comment['deletion']>,
  name: string,
): string {
  const isYou = name === 'you'
  if (deletion === 'BY_ADMIN') {
    return isYou
      ? 'An admin removed your comment'
      : `An admin removed a comment by ${name}`
  }
  return `${isYou ? 'You' : name} deleted a comment`
}

export function describeAddError(error: Error): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'ARCHIVED_GROUP':
        return 'This group has been archived, so nobody can comment any more.'
      case 'EXPENSE_NOT_FOUND':
        return 'This expense has been deleted, so nobody can comment on it any more.'
      case 'ACCESS_DENIED':
        return 'You’re not in this group any more, so you can’t comment.'
      case 'VALIDATION_ERROR': {
        const { fields, general } = formErrors(error, ['text'])
        return [fields.text, ...general].filter(Boolean).join(' ')
      }
    }
  }
  // Sending it again is safe, so it needn't say that it may have arrived.
  return describeFailure(error)
}

export function describeDeleteError(error: Error, isOwn: boolean): string {
  if (!(error instanceof ApiError) || error.status >= 500) {
    return isOwn
      ? 'We can’t tell whether it was deleted. Delete it again to be sure.'
      : 'We can’t tell whether it was removed. Remove it again to be sure.'
  }
  switch (error.code) {
    case 'COMMENT_NOT_FOUND':
      return 'This comment is no longer there.'
    case 'ACCESS_DENIED':
      return `You can’t ${isOwn ? 'delete' : 'remove'} this comment any more.`
  }
  return describeFailure(error)
}
