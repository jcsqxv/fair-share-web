import { cn } from 'cn'

/** The name with its mark: one share fitted into the square of the whole. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 text-[min(1.3125rem,6.6vw)] font-black tracking-tight',
        className,
      )}
    >
      <LogoMark className="size-7" />
      FairShare
    </span>
  )
}

/** The mark has colours of its own, the same in both themes. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={cn('block shrink-0', className)}
    >
      <rect width="100" height="100" fill="#45d3b3" />
      <path d="M0 100V20.21A79.79 79.79 0 0 1 79.79 100Z" fill="#5b32e7" />
    </svg>
  )
}

/** For pages outside the app itself, which have nothing else on top. */
export function LogoBar({
  isLink = false,
  isOpening = false,
}: {
  isLink?: boolean
  /** The app follows, so the logo is where its bar has it. */
  isOpening?: boolean
}) {
  return (
    <header className="flex h-16 items-center app-bar border-b">
      {isOpening && (
        <span className="mr-3 hidden size-11 [:root[data-sidebars]_&]:block" />
      )}
      {isLink ? (
        // Loads the app afresh, which leaves behind what the page said.
        <a href="/" className="inline-flex min-h-11 items-center">
          <Logo />
          <span className="sr-only">, home</span>
        </a>
      ) : (
        <Logo />
      )}
    </header>
  )
}
