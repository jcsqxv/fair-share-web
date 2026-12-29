import { usePageTitle } from '@/app/usePageTitle'
import { LogoBar } from '@/components/Logo'
import { PlainPage } from '@/components/PlainPage'
import { Button } from '@/components/ui/button'
import { checkDeletion } from './confirmDeletion'
import type { Step } from './deletion'

const words: Record<Step, { title: string; message: string }> = {
  deleting: {
    title: 'Deleting your account…',
    message: 'This can take a few seconds.',
  },
  'asking-again': {
    title: 'Confirm it’s you again',
    message:
      'Your sign-in wasn’t recent enough, so nothing is deleted yet. Opening the sign-in page…',
  },
  checking: {
    title: 'The connection dropped',
    message: 'Finding out whether your account is deleted…',
  },
  unclear: {
    title: 'The connection dropped',
    message:
      'Your account may or may not be deleted. Check your connection, then find out here.',
  },
}

/** In place of the whole app while the account is being deleted. */
export function Deleting({ step }: { step: Step }) {
  const { title, message } = words[step]
  usePageTitle(title)
  return (
    <div className="flex min-h-svh flex-col">
      <LogoBar />
      <main className="flex flex-1 flex-col">
        <PlainPage key={step} isAlert title={title} message={message}>
          {step === 'unclear' && (
            <Button
              size="lg"
              className="max-md:w-full"
              onClick={() => void checkDeletion()}
            >
              Check again
            </Button>
          )}
        </PlainPage>
      </main>
    </div>
  )
}
