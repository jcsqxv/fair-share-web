import type { ComponentProps } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import { Slot } from 'radix-ui'

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 text-base leading-tight font-bold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:border-transparent disabled:bg-disabled disabled:text-disabled-foreground [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        /** The one main thing to do on the page. */
        default:
          'bg-primary text-primary-foreground hover:bg-you-hover active:bg-you-pressed',
        outline:
          'border-2 border-foreground text-foreground hover:bg-hover active:bg-pressed',
        /** The way out of a problem. */
        strong: 'bg-selected text-selected-foreground hover:opacity-85',
        /** The main thing to do inside a bright block. */
        ink: 'bg-ink text-white hover:bg-ink/85',
        /** The main thing to do inside a violet block. */
        light: 'bg-white text-ink hover:bg-white/85',
        destructive:
          'border-2 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground active:border-destructive-pressed active:bg-destructive-pressed active:text-destructive-foreground',
        link: 'text-foreground underline underline-offset-4 hover:no-underline',
      },
      size: {
        default: 'min-h-12 px-5.5',
        lg: 'min-h-14 px-7 text-lg',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}
