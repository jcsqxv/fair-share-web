import { useRef, type ReactNode } from 'react'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import { useSeen, type SeenName } from './useSeen'

const texts: Record<Exclude<SeenName, 'tour' | 'hint-sidebar'>, string> = {
  'hint-recurring': 'Rent or internet? Choose how often, and it adds itself.',
  'hint-photos': 'Add the receipt, so nobody has to ask what it was.',
  'hint-worked-out':
    'Not sure about an amount? This shows every expense and payment behind it.',
  'hint-approve-people':
    'Turn this off, and anyone with the link is in straight away.',
}

type HintProps = { name: keyof typeof texts; className?: string }

/**
 * One line about what is just above it. Put both in a box of their own, as "Got
 * it" gives the focus to the first control there.
 */
export function Hint({ name, className }: HintProps) {
  const { see } = useSeen()
  const box = useRef<HTMLDivElement>(null)
  return (
    <div ref={box} className={cn(tip, className)}>
      <span className="min-w-0 flex-[1_1_9rem] text-pretty">{texts[name]}</span>
      <TipButton
        onClick={() => {
          box.current?.parentElement
            ?.querySelector<HTMLElement>('a, button, input')
            ?.focus()
          see(name)
        }}
      >
        Got it
      </TipButton>
    </div>
  )
}

export const tip =
  'flex flex-wrap items-center gap-x-5 gap-y-2 bg-muted px-4.5 py-3.5 text-md leading-snug text-ink'

type TipButtonProps = {
  asChild?: boolean
  onClick?: () => void
  children: ReactNode
}

export const TipButton = (props: TipButtonProps) => (
  <Button
    type={props.asChild ? undefined : 'button'}
    variant="link"
    className="min-h-11 px-0 text-md text-ink"
    {...props}
  />
)
