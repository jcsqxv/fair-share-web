import { useEffect, useState, type RefObject } from 'react'

import type { components } from '@/api/schema'
import { useTell } from '@/app/messages'
import {
  getOutcome,
  openKeycloakPage,
  takeOutcome,
  type KeycloakAction,
} from '@/auth/keycloakPage'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Notice } from '@/components/ui/notice'

const failures: Record<KeycloakAction, string> = {
  UPDATE_EMAIL: 'Your email couldn’t be changed. You can try again.',
  UPDATE_PASSWORD: 'Your password couldn’t be changed. You can try again.',
}

type SigningInProps = {
  account: components['schemas']['UserDetailDTO']
  /** Whether the form above holds anything that would be lost. */
  isChanged: boolean
  /** Set on the way out, so that the browser doesn't ask as well. */
  leavingRef: RefObject<boolean>
}

/** The email and password, which Keycloak keeps and has pages for. */
export function SigningIn({ account, isChanged, leavingRef }: SigningInProps) {
  const tell = useTell()
  const [problem, setProblem] = useState(() => {
    const outcome = getOutcome()
    return outcome?.status === 'error' ? failures[outcome.action] : undefined
  })
  const [opening, setOpening] = useState<KeycloakAction>()
  /** What waits for an answer about the changes in the form. */
  const [asked, setAsked] = useState<KeycloakAction>()

  useEffect(() => {
    const { action, status } = takeOutcome() ?? {}
    // An email says by itself whether it's the new one.
    if (action === 'UPDATE_PASSWORD' && status === 'success')
      tell('Password changed')
  }, [tell])

  async function open(action: KeycloakAction) {
    setProblem(undefined)
    setOpening(action)
    leavingRef.current = true
    try {
      await openKeycloakPage(action, '/account/profile')
    } catch {
      setProblem(
        'Couldn’t reach the sign-in page. Check your connection, then try again.',
      )
    } finally {
      // Still here, or brought back by the browser.
      leavingRef.current = false
      setOpening(undefined)
    }
  }

  const { email, linkedProviders } = account
  const isGoogleOnly =
    linkedProviders.length > 0 &&
    linkedProviders.every((name) => name.toLowerCase() === 'google')
  const rows = [
    { action: 'UPDATE_EMAIL', title: 'Email', detail: email },
    {
      action: 'UPDATE_PASSWORD',
      title: 'Password',
      detail: 'You’ll sign in again first',
    },
  ] as const
  return (
    <Section title="Signing in" className="mt-12">
      {problem && (
        <Notice role="alert" tone="problem" className="mb-4 md:px-5">
          {problem}
        </Notice>
      )}
      {isGoogleOnly ? (
        <p>
          You sign in with Google, as{' '}
          <span className="font-medium wrap-anywhere">{email}</span>. Change
          your email or password in your Google account.
        </p>
      ) : (
        <ul className="border-b">
          {rows.map(({ action, title, detail }) => (
            <li
              key={action}
              className="flex min-h-19 flex-wrap items-center gap-x-4 gap-y-2 border-t py-2.5"
            >
              <p className="min-w-0 flex-[1_1_8rem] wrap-anywhere">
                <span className="block text-lg leading-[1.3] font-medium">
                  {title}
                </span>{' '}
                <span className="block text-muted-foreground">{detail}</span>
              </p>
              <Button
                variant="outline"
                className="px-3.5"
                aria-label={`Change your ${title.toLowerCase()}`}
                onClick={() => {
                  if (opening) return
                  if (isChanged) setAsked(action)
                  else void open(action)
                }}
              >
                {opening === action ? 'Opening…' : 'Change'}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={asked !== undefined}
        title="Leave without saving?"
        description="Your changes will be lost."
        confirmLabel="Leave"
        dismissLabel="Keep editing"
        destructive
        onConfirm={() => {
          setAsked(undefined)
          if (asked) void open(asked)
        }}
        onDismiss={() => setAsked(undefined)}
      />
    </Section>
  )
}
