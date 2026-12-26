import type { ComponentProps, ReactNode } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import {
  CircleAlertIcon,
  InfoIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from 'lucide-react'

const noticeVariants = cva(
  'flex flex-wrap items-center gap-3 rounded-xl px-4 py-3.5 text-foreground',
  {
    variants: {
      tone: {
        info: 'bg-owed-soft [&>svg]:text-owed',
        warning: 'bg-owe-soft [&>svg]:text-owe',
        error: 'bg-destructive-soft [&>svg]:text-destructive',
      },
    },
  },
)

type Tone = NonNullable<VariantProps<typeof noticeVariants>['tone']>

const icons: Record<Tone, LucideIcon> = {
  info: InfoIcon,
  warning: TriangleAlertIcon,
  error: CircleAlertIcon,
}

type NoticeProps = ComponentProps<'div'> & { tone?: Tone; action?: ReactNode }

/** Add `role="alert"` when it appears in answer to something the person did. */
export function Notice({
  tone = 'info',
  action,
  className,
  children,
  ...props
}: NoticeProps) {
  const Icon = icons[tone]
  return (
    <div
      data-slot="notice"
      className={cn(noticeVariants({ tone }), className)}
      {...props}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <div className="min-w-0 flex-[1_1_12rem]">{children}</div>
      {action}
    </div>
  )
}
