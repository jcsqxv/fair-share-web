import type { ReactNode, Ref } from 'react'

import { Button } from '@/components/ui/button'
import { photoTypes, refusePhoto } from './photos'

type PhotoButtonProps = {
  /** For a screen reader, when the text alone doesn't say what it's for. */
  label?: string
  variant?: 'outline' | 'strong'
  /** Keeps its place for the keyboard, but takes nothing. */
  isBusy?: boolean
  onChoose: (photo: File) => void
  /** Gets why the file can't be used. */
  onRefuse: (reason: string) => void
  ref?: Ref<HTMLInputElement>
  children: ReactNode
}

/** A file field that looks like a button, and acts as soon as one is chosen. */
export function PhotoButton({
  label,
  variant = 'outline',
  isBusy = false,
  onChoose,
  onRefuse,
  ref,
  children,
}: PhotoButtonProps) {
  return (
    <Button
      asChild
      variant={variant}
      className={`relative has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring ${isBusy ? 'pointer-events-none border-transparent bg-disabled text-disabled-foreground' : ''}`}
    >
      <label>
        {children}
        <input
          ref={ref}
          type="file"
          accept={photoTypes.join()}
          aria-label={label}
          aria-disabled={isBusy || undefined}
          className="sr-only"
          onClick={(event) => {
            if (isBusy) event.preventDefault()
          }}
          onChange={(event) => {
            const file = event.target.files?.[0]
            // The same file can then be chosen again.
            event.target.value = ''
            if (!file || isBusy) return
            const refusal = refusePhoto(file)
            if (refusal) onRefuse(refusal)
            else onChoose(file)
          }}
        />
      </label>
    </Button>
  )
}
