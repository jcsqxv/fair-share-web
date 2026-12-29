import { Button } from '@/components/ui/button'

type PhoneLinkProps = { number: string }

/** Opens a chat with a number, which WhatsApp wants as digits alone. */
export function WhatsAppLink({ number }: PhoneLinkProps) {
  return (
    <Button asChild variant="outline" className="px-3.5">
      <a
        href={`https://wa.me/${number.replace(/\D/g, '')}`}
        target="_blank"
        rel="noopener noreferrer"
      >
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
