import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'

import { api, unwrap } from '@/api/client'
import { describeFailure } from '@/api/describeFailure'
import { ApiError } from '@/api/errors'
import { Queries } from '@/app/Queries'
import { usePageTitle } from '@/app/usePageTitle'
import { ErrorReference } from '@/components/ErrorReference'
import { Loading } from '@/components/Loading'
import { LogoBar } from '@/components/Logo'
import { PlainPage } from '@/components/PlainPage'
import { Button } from '@/components/ui/button'

const messages = {
  ACTIVITY:
    'You won’t get emails about activity any more. You’ll still see it in the app.',
  REMINDERS:
    'You won’t get reminders by email any more. You’ll still see them in the app.',
}

/** Where every email's unsubscribe link leads. Needs no sign-in. */
export function UnsubscribePage() {
  return (
    <Queries>
      <Unsubscribing />
    </Queries>
  )
}

function Unsubscribing() {
  const token = useSearchParams()[0].get('token') ?? ''
  usePageTitle('Unsubscribe')
  return (
    <div className="flex min-h-svh flex-col">
      <LogoBar />
      <main className="flex flex-1 flex-col">
        {token ? <Unsubscribe token={token} /> : <BadLink />}
      </main>
    </div>
  )
}

function Unsubscribe({ token }: { token: string }) {
  // Opening the page is what unsubscribes. As a query, it's sent only once,
  // however often the page renders.
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ['unsubscribe', token],
    queryFn: () =>
      unwrap(
        api.POST('/api/v1/email/unsubscribe', { params: { query: { token } } }),
      ),
    staleTime: Infinity,
    retry: false,
  })

  if (data) {
    return (
      <PlainPage
        isAlert
        title="You’re unsubscribed"
        message={messages[data.unsubscribed]}
      >
        <EmailSettings />
      </PlainPage>
    )
  }
  if (error instanceof ApiError && error.code === 'INVALID_UNSUBSCRIBE_TOKEN') {
    return <BadLink />
  }
  if (error) {
    return (
      <PlainPage
        isAlert
        shapes="broken"
        title="We couldn’t unsubscribe you"
        message={
          <>
            {describeFailure(error)}
            <ErrorReference error={error} />
          </>
        }
      >
        <Button
          size="lg"
          className="max-md:w-full"
          // Not disabled while it's sent, as that would lose the focus.
          aria-disabled={isFetching || undefined}
          onClick={() => {
            if (!isFetching) void refetch()
          }}
        >
          {isFetching ? 'Trying…' : 'Try again'}
        </Button>
      </PlainPage>
    )
  }
  return <Loading label="Unsubscribing you…" />
}

const BadLink = () => (
  <PlainPage
    isAlert
    title="This link doesn’t work"
    message="It may be incomplete. You can turn emails off in your email settings."
  >
    <EmailSettings />
  </PlainPage>
)

const EmailSettings = () => (
  <Button asChild variant="outline" size="lg" className="max-md:w-full">
    <Link to="/account/emails">Change email settings</Link>
  </Button>
)
