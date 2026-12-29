import { Button } from '@/components/ui/button'
import { whatsAppUrl } from './whatsApp'

type PhoneLinkProps = { number: string }

/** Opens a chat with a number. */
export function WhatsAppLink({ number }: PhoneLinkProps) {
  return (
    <Button asChild variant="outline" className="px-3.5">
      <a href={whatsAppUrl(number)} target="_blank" rel="noopener noreferrer">
        <span>
          Message on WhatsApp
          <span className="sr-only">, opens a new tab</span>
        </span>
      </a>
    </Button>
  )
}

export function CallLink({ number }: PhoneLinkProps) {
  return (
    <Button asChild variant="outline" className="px-3.5">
      <a href={`tel:${number}`}>Call</a>
    </Button>
  )
}
