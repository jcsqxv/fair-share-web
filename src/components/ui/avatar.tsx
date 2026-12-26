import { cn } from 'cn'
import { Avatar as AvatarPrimitive } from 'radix-ui'

type AvatarProps = {
  name: string
  src?: string | null | undefined
  className?: string
}

/**
 * A photo, or initials when there is none or its link has run out. Hidden from
 * screen readers, so always show or announce the name beside it.
 */
export function Avatar({ name, src, className }: AvatarProps) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      aria-hidden="true"
      className={cn(
        'inline-flex size-9 shrink-0 overflow-hidden rounded-full bg-owed-soft text-sm font-semibold text-owed select-none',
        className,
      )}
    >
      {src && (
        <AvatarPrimitive.Image
          src={src}
          alt=""
          className="size-full object-cover"
        />
      )}
      <AvatarPrimitive.Fallback className="flex size-full items-center justify-center">
        {initials(name)}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  )
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/)
  const chosen = words.length > 1 ? [words[0], words.at(-1)] : words
  // Spreading keeps a letter outside the basic Unicode range in one piece.
  return chosen
    .map((word) => [...(word ?? '')][0] ?? '')
    .join('')
    .toLocaleUpperCase()
}
