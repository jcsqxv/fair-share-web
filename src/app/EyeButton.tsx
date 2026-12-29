import { EyeIcon, EyeOffIcon } from 'lucide-react'

import { hideAmounts, useHidden } from '@/money/hidden'

/** Hides every amount, or shows them again. */
export function EyeButton() {
  const isHidden = useHidden()
  const label = isHidden ? 'Show amounts' : 'Hide amounts'
  const Icon = isHidden ? EyeOffIcon : EyeIcon
  return (
    <button
      type="button"
      aria-label={label}
      data-tip={label}
      onClick={() => hideAmounts(!isHidden)}
      className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center hover:bg-muted"
    >
      <Icon aria-hidden="true" />
    </button>
  )
}
