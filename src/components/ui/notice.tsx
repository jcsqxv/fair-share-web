import type { ComponentProps, ReactNode } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const noticeVariants = cva(
  'flex flex-wrap items-center gap-x-5 gap-y-3 py-3.5 pr-5 pl-5 text-[1.0625rem] leading-snug font-medium md:pr-10 md:pl-10',
  {
    variants: {
      tone: {
        info: 'bg-settled',
        problem: 'block-problem',
      },
    },
    defaultVariants: { tone: 'info' },
  },
)

type NoticeProps = ComponentProps<'div'> &
  VariantProps<typeof noticeVariants> & { action?: ReactNode }

/** Add `role="alert"` when it appears in answer to something the person did. */
export function Notice({
  tone,
  action,
  className,
  children,
  ...props
}: NoticeProps) {
  return (
    <div
      data-slot="notice"
      className={cn(noticeVariants({ tone }), className)}
      {...props}
    >
      <div className="min-w-0 flex-[1_1_12rem]">{children}</div>
      {action}
    </div>
  )
}
