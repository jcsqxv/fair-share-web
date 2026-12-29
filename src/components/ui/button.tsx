import type { ComponentProps } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import { Slot } from 'radix-ui'

const buttonVariants = cva(
  "inline-flex max-w-full shrink-0 cursor-pointer items-center justify-center gap-2 py-1.5 text-center text-base leading-tight font-medium transition-[background-color,opacity] duration-120 disabled:pointer-events-none disabled:border-transparent disabled:bg-disabled disabled:text-disabled-foreground [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        /** The one main thing to do on the page. */
        default:
          'bg-primary text-primary-foreground hover:opacity-88 active:opacity-75',
        outline: 'border-2 border-ink text-ink hover:bg-ink/9 active:bg-ink/18',
        /** Never filled, and never on a coloured block, where red is hard to read. */
        destructive:
          'border-2 border-destructive text-destructive hover:bg-destructive/9 active:bg-destructive/18',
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
