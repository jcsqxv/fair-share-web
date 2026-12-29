import { useEffect, useRef } from 'react'

import { nameMoment } from '@/app/dates'
import { usePeople } from '@/balances/usePeople'
import { ErrorReference } from '@/components/ErrorReference'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { describeDeleted, describeDeleteError } from './describeComments'
import { useDeleteComment, type Comment, type Subject } from './useComments'

type CommentRowProps = { subject: Subject; comment: Comment }

/** A comment, or the trace of a deleted one. */
export function CommentRow({ subject, comment }: CommentRowProps) {
  const { author, createdAt, text, deletion, canDelete } = comment
  const { you, shapes, nameOf, shortOf } = usePeople(subject.groupId)
  const isOwn = author.id === you
  const name = nameOf(author.id, author.displayName)
  const whose = isOwn ? 'your' : `${shortOf(author.id, author.displayName)}’s`
  const remove = useDeleteComment(subject, comment, isOwn)

  const row = useRef<HTMLLIElement>(null)
  const isGone = Boolean(deletion)
  const { isSuccess } = remove
  useEffect(() => {
    if (!isGone || !isSuccess) return
    // The button went away with the focus, unless they went on meanwhile.
    if (document.activeElement === document.body) {
      row.current?.focus({ preventScroll: true })
    }
  }, [isGone, isSuccess])

  return (
    <li
      ref={row}
      tabIndex={-1}
      className={`flex gap-4 border-t py-3.5 ${isGone ? 'items-center' : ''}`}
    >
      <Avatar
        shape={shapes.get(author.id)}
        tone={isOwn ? 'you' : 'other'}
        className={`size-11 ${isGone ? 'opacity-50' : ''}`}
      />
      {deletion ? (
        <p className="min-w-0 flex-1 wrap-anywhere text-muted-foreground">
          {describeDeleted(deletion, name)}
        </p>
      ) : (
        <div className="min-w-0 flex-1 wrap-anywhere">
          <div className="flex items-start justify-between gap-x-4">
            <p className="min-w-0">
              <span className="mr-2.5 text-md font-medium">
                {isOwn ? 'You' : name}
              </span>{' '}
              <span className="text-muted-foreground">
                {nameMoment(createdAt)}
              </span>
            </p>{' '}
            {canDelete && (
              <ConfirmDialog
                trigger={
                  <Button
                    variant="link"
                    // Not disabled, as that would lose the focus.
                    aria-disabled={remove.isPending || undefined}
                    onClick={(event) => {
                      if (remove.isPending) event.preventDefault()
                    }}
                    className="-my-2.5 -mr-2 min-h-11 px-2 font-normal text-muted-foreground"
                  >
                    <span>
                      {isOwn
                        ? remove.isPending
                          ? 'Deleting…'
                          : 'Delete'
                        : remove.isPending
                          ? 'Removing…'
                          : 'Remove'}{' '}
                      <span className="sr-only">{whose} comment</span>
                    </span>
                  </Button>
                }
                title={
                  isOwn ? 'Delete your comment?' : `Remove ${whose} comment?`
                }
                description={
                  isOwn
                    ? 'The others see that you deleted one, not what it said.'
                    : 'The others see that an admin removed it, not what it said.'
                }
                confirmLabel={isOwn ? 'Delete it' : 'Remove it'}
                dismissLabel="Keep it"
                destructive
                onConfirm={() => remove.mutate()}
              />
            )}
          </div>{' '}
          <p className="mt-0.5 text-md whitespace-pre-line">{text}</p>
          {remove.error && (
            <p role="alert" className="mt-1.5 font-medium text-problem-text">
              {describeDeleteError(remove.error, isOwn)}
              <ErrorReference error={remove.error} />
            </p>
          )}
        </div>
      )}
    </li>
  )
}
