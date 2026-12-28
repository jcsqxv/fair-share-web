import type { components } from '@/api/schema'
import { netBalances } from '@/balances/standing'
import { useBalances } from '@/balances/useBalances'
import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'
import { describeAdminError } from './describeAdminError'
import { Box } from './Box'
import { setArchived, useArchive, useReloadGroups } from './useManageGroup'

const isAnyoneOwing = (raw: Parameters<typeof netBalances>[0]) =>
  [...netBalances(raw).values()].some((amount) => amount !== 0)

type ArchiveGroupProps = { group: components['schemas']['GroupDetailDTO'] }

/** For admins: makes a group read only, or lets it change again. */
export function ArchiveGroup({ group }: ArchiveGroupProps) {
  const isArchived = group.status === 'ARCHIVED'
  const balances = useBalances(group.id)
  const tell = useTell()
  const reload = useReloadGroups()
  const archive = useArchive(group.id, (archived) =>
    // The button that was pressed goes away.
    tell(`${group.name} is ${archived ? 'archived' : 'open again'}`, {
      takesFocus: true,
      ...(archived && {
        undo: () => setArchived(group.id, false).finally(reload),
      }),
    }),
  )
  return (
    <Section title="Archive">
      {archive.error && (
        <Notice role="alert" tone="problem" className="mb-3 md:px-5">
          {describeAdminError(archive.error)}
          <ErrorReference error={archive.error} />
        </Notice>
      )}
      <p className="mb-3">
        {isArchived
          ? 'This group is archived. Everyone can still read it, but nothing can be added until you reopen it.'
          : 'Everyone can still read it, but nothing can be added. You can undo this.'}
      </p>
      {isArchived ? (
        <Button
          variant="outline"
          disabled={archive.isPending}
          onClick={() => archive.mutate(false)}
        >
          {archive.isPending ? 'Reopening…' : 'Reopen group'}
        </Button>
      ) : balances.isLoadingError ? (
        <Notice
          role="alert"
          tone="problem"
          className="md:px-5"
          action={
            <Button variant="outline" onClick={() => void balances.refetch()}>
              Try again
            </Button>
          }
        >
          Couldn’t check whether everyone is square.
          <ErrorReference error={balances.error} />
        </Notice>
      ) : (
        balances.data &&
        (isAnyoneOwing(balances.data.raw) ? (
          <Box>Everyone has to be square first.</Box>
        ) : (
          <ConfirmDialog
            trigger={
              <Button variant="outline" disabled={archive.isPending}>
                {archive.isPending ? 'Archiving…' : 'Archive group'}
              </Button>
            }
            title={`Archive ${group.name}?`}
            description="Everyone can still read it, but nobody can add or change anything until an admin reopens it."
            confirmLabel="Archive"
            dismissLabel="Not now"
            onConfirm={() => archive.mutate(true)}
          />
        ))
      )}
    </Section>
  )
}
