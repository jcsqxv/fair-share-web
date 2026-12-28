import { useEffect, useRef, useState, type SubmitEvent } from 'react'

import { ApiError } from '@/api/errors'
import { formErrors } from '@/api/formErrors'
import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import { ErrorReference } from '@/components/ErrorReference'
import { AskBeforeLeaving } from '@/components/AskBeforeLeaving'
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
  const tell = useTell()
  // What the form started with, and then what it last saved. The group itself
  // takes a moment to show a save, and others can change it meanwhile.
  const [kept, setKept] = useState(saved)
  const sent = useRef(saved)
  const update = useUpdateGroup(group.id, () => {
    setKept(sent.current)
    tell('Changes saved')
  })
  const isChanged = (['name', 'description'] as const).some((field) => {
    const typed = details[field].trim()
    return typed !== kept[field].trim() && typed !== saved[field].trim()
  })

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
    else {
      sent.current = { name, description }
      update.mutate(changes)
    }
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-5.5"
    >
      <AskBeforeLeaving isChanged={isChanged} />
      {general && (
        <Notice role="alert" tone="problem" className="md:px-5">
          {general}
          <ErrorReference error={update.error} />
        </Notice>
      )}
      <DetailsFields
        details={details}
        problems={{ ...refused.fields, ...problems }}
        onChange={setDetails}
      />
      {/* Not disabled while it saves, as that would lose the focus. */}
      <Button type="submit" className="self-start">
        {update.isPending ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  )
}
