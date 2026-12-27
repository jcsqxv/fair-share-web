import { useRef, useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'

import { usePageTitle } from '@/app/usePageTitle'
import { PageTitle } from '@/components/PageTitle'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { inviteCode } from './inviteCode'

/** For someone in the app who was sent a link. The next page asks. */
export function JoinPage() {
  usePageTitle('Join a group')
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [link, setLink] = useState('')
  // Not while someone is still typing their first try.
  const [isChecked, setIsChecked] = useState(false)
  const code = inviteCode(link)
  const problem = link.trim()
    ? 'That isn’t a FairShare invite link'
    : 'Paste an invite link'

  function submit(event: SubmitEvent) {
    event.preventDefault()
    setIsChecked(true)
    if (code) void navigate(`/join/${code}`)
    else input.current?.focus()
  }

  return (
    <>
      <PageTitle>Join a group</PageTitle>
      <form
        noValidate
        onSubmit={submit}
        className="flex max-w-180 flex-col items-start gap-5.5 px-5 pb-12 md:px-10"
      >
        <p className="text-[1.0625rem]">
          Paste the invite link someone sent you. You’ll see the group before
          you join.
        </p>
        <Field
          label="Invite link"
          error={isChecked && !code ? problem : undefined}
          className="w-full"
        >
          {(control) => (
            <Input
              {...control}
              ref={input}
              value={link}
              onChange={(event) => setLink(event.target.value)}
              onPaste={() => setIsChecked(true)}
              inputMode="url"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
          )}
        </Field>
        <Button type="submit" size="lg">
          Continue
        </Button>
      </form>
    </>
  )
}
