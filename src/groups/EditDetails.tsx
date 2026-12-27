import { useEffect, useRef, useState, type SubmitEvent } from 'react'

import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import type { components } from '@/api/schema'
import { Outcome } from '@/components/Outcome'
import { useOutcome } from '@/components/useOutcome'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/notice'
import { describeAdminError } from './describeAdminError'
import { checkDetails, type Details } from './details'
import { DetailsFields } from './DetailsFields'
import { useUpdateGroup } from './useManageGroup'

const fields = ['name', 'description'] as const

type EditDetailsProps = { group: components['schemas']['GroupDetailDTO'] }

/** For admins: a group's name and description. */
export function EditDetails({ group }: EditDetailsProps) {
  const saved = { name: group.name, description: group.description ?? '' }
  const [details, setDetails] = useState<Details>(saved)
  // From the first try on, the messages keep up with what is typed.
  const [tries, setTries] = useState(0)
  const problems = tries > 0 ? checkDetails(details) : {}
  const [report, tell] = useOutcome()
  const update = useUpdateGroup(group.id, () => tell('Saved'))

  const isInvalid =
    update.error instanceof ApiError && update.error.code === 'VALIDATION_ERROR'
  const refused = formErrors(isInvalid ? update.error : null, fields)
  const general = update.error
    ? isInvalid
      ? refused.general.join(' ')
      : describeAdminError(update.error)
    : ''

  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  }, [tries, update.error])

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (update.isPending) return
    update.reset()
    setTries(tries + 1)
    if (Object.keys(checkDetails(details)).length > 0) return

    const name = details.name.trim()
    const description = details.description.trim()
    setDetails({ name, description })
    // Only what changed, or it would undo what another admin just did.
    const changes = {
      ...(name !== saved.name && { name }),
      // Empty clears it. The API takes null as "leave it as it is".
      ...(description !== saved.description && { description }),
    }
    if (Object.keys(changes).length === 0) tell('Nothing to save')
    else update.mutate(changes)
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-5.5"
    >
      {general && (
        <Notice role="alert" tone="problem" className="md:px-5">
          {general}
        </Notice>
      )}
      <DetailsFields
        details={details}
        problems={{ ...refused.fields, ...problems }}
        onChange={setDetails}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 [&_[role=status]]:mb-0">
        {/* Not disabled while it saves, as that would lose the focus. */}
        <Button type="submit">
          {update.isPending ? 'Saving…' : 'Save changes'}
        </Button>
        <Outcome report={report} />
      </div>
    </form>
  )
}
