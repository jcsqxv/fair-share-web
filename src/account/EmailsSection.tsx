import { describeFailure } from '@/api/describeFailure'
import type { components } from '@/api/schema'
import { ErrorReference } from '@/components/ErrorReference'
import { Checkbox } from '@/components/ui/checkbox'
import { Notice } from '@/components/ui/notice'
import { useUpdateAccount } from './useUpdateAccount'

const kinds = [
  {
    field: 'activityEmails',
    label: 'Activity',
    description: 'Payments, requests to join and changes to a group',
  },
  {
    field: 'reminderEmails',
    label: 'Reminders',
    description: 'When you owe someone, or something needs you',
  },
] as const

type EmailsSectionProps = { account: components['schemas']['UserDetailDTO'] }

export function EmailsSection({ account }: EmailsSectionProps) {
  return (
    <div className="border-b">
      {kinds.map((kind) => (
        <EmailKind key={kind.field} {...kind} isOn={account[kind.field]} />
      ))}
    </div>
  )
}

type EmailKindProps = (typeof kinds)[number] & { isOn: boolean }

function EmailKind({ field, label, description, isOn }: EmailKindProps) {
  const update = useUpdateAccount()
  const wanted = update.isPending ? update.variables[field] : undefined
  return (
    <div className="border-t py-2.5">
      <Checkbox
        label={label}
        description={description}
        checked={wanted ?? isOn}
        onChange={(event) => {
          if (!update.isPending) {
            update.mutate({ [field]: event.target.checked })
          }
        }}
      />
      {update.error && (
        <Notice role="alert" tone="problem" className="mt-3 md:px-5">
          {describeFailure(update.error)}
          <ErrorReference error={update.error} />
        </Notice>
      )}
    </div>
  )
}
