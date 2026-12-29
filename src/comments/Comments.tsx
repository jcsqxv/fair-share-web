import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

import { ErrorReference } from '@/components/ErrorReference'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { useGroup } from '@/groups/useGroup'
import { CommentForm } from './CommentForm'
import { CommentRow } from './CommentRow'
import { COMMENTS } from './place'
import type { CommentList, Subject } from './useComments'
import { useSteadyRows } from './useSteadyRows'

type CommentsProps = {
  subject: Subject
  /** From `useComments`, which the page calls before it has its subject. */
  list: CommentList
  /** How many there are, without deleted ones. */
  count: number
  canComment: boolean
  hint?: string | undefined
  /** What is being written, which the page asks about when it's left. */
  text: string
  onTextChange: (text: string) => void
}

/** What people say about an expense or a payment, the newest at the bottom. */
export function Comments({
  subject,
  list,
  count,
  canComment,
  hint,
  text,
  onTextChange,
}: CommentsProps) {
  const group = useGroup(subject.groupId).group.data
  const heading = useRef<HTMLSpanElement>(null)
  const isAskedFor = useIsAskedFor()
  const isReady = !list.isPending
  useEffect(() => {
    const title = heading.current
    if (!isAskedFor || !isReady || !title) return
    const { activeElement } = document
    // They went on to something else while it loaded.
    if (activeElement !== title && !activeElement?.matches('body, main')) return
    title.focus({ preventScroll: true })
    title.closest('section')?.scrollIntoView()
  }, [isAskedFor, isReady])

  const box = useRef<HTMLDivElement>(null)
  const rows = useRef<HTMLOListElement>(null)
  const { askFrom } = useSteadyRows(box, rows)

  const comments = list.data?.rows.toReversed() ?? []
  // What was typed stays when nobody can comment any more.
  const hasField = canComment || text.trim() !== ''
  if (!hasField && count === 0 && comments.length === 0) return null

  // With all of them here, their number can't differ from what is shown.
  const shownCount =
    list.data && !list.hasNextPage
      ? comments.filter(({ deletion }) => !deletion).length
      : count
  const isArchived = group?.status === 'ARCHIVED'
  return (
    <Section
      id={COMMENTS}
      title={
        <span
          ref={heading}
          tabIndex={-1}
          data-takes-focus={isAskedFor || undefined}
          className="outline-none"
        >
          Comments{' '}
          {shownCount > 0 && (
            <span className="text-base font-normal tracking-normal text-muted-foreground">
              {shownCount}
            </span>
          )}
        </span>
      }
    >
      <div ref={box}>
        {list.isPending && count > 0 && (
          <div role="status">
            <span className="sr-only">Loading the comments…</span>
            <div aria-hidden="true" className="grid animate-waiting gap-1">
              <div className="h-16 bg-muted" />
              <div className="h-16 bg-muted" />
            </div>
          </div>
        )}
        {list.isLoadingError && (
          <Notice
            role="alert"
            tone="problem"
            className="md:px-5"
            action={
              <Button variant="outline" onClick={() => void list.refetch()}>
                Try again
              </Button>
            }
          >
            Couldn’t load the comments.
            <ErrorReference error={list.error} />
          </Notice>
        )}
        {list.isFetchNextPageError && (
          <Notice role="alert" tone="problem" className="mb-4 md:px-5">
            Couldn’t load earlier comments. Try again.
            <ErrorReference error={list.error} />
          </Notice>
        )}
        {list.hasNextPage && (
          <Button
            variant="outline"
            className="mb-4"
            // Not disabled while it loads, as that would lose the focus.
            aria-disabled={list.isFetchingNextPage || undefined}
            onClick={({ currentTarget }) => {
              if (list.isFetchingNextPage) return
              askFrom(currentTarget)
              void list.fetchNextPage()
            }}
          >
            {list.isFetchingNextPage ? 'Loading…' : 'Show earlier comments'}
          </Button>
        )}
        {comments.length > 0 && (
          <ol ref={rows} className="border-b">
            {comments.map((comment) => (
              <CommentRow
                key={comment.id}
                subject={subject}
                comment={comment}
              />
            ))}
          </ol>
        )}
      </div>
      {hasField ? (
        <div className={comments.length > 0 ? 'pt-4' : 'border-t pt-4'}>
          <CommentForm
            subject={subject}
            groupName={group?.name ?? 'this group'}
            text={text}
            onTextChange={onTextChange}
            closed={
              canComment
                ? undefined
                : `${isArchived ? 'This group has been archived, so nobody' : 'This changed in the meantime, so nobody'} can comment any more.`
            }
            hint={hint}
          />
        </div>
      ) : (
        isArchived && (
          <p className="pt-4 text-muted-foreground">
            Nobody can comment any more, as this group is archived.
          </p>
        )
      )}
    </Section>
  )
}

/** Whether a link led here, rather than going back or a reload. */
function useIsAskedFor() {
  const { hash, key } = useLocation()
  const isReturn = useNavigationType() === 'POP' && key !== 'default'
  return hash === `#${COMMENTS}` && !isReturn
}
