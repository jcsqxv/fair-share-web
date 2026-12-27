import { moves } from '@/app/movement'

/** What the blocks at the top of a group's pages share. */
export const row = 'flex flex-wrap gap-1 md:min-h-55 md:flex-nowrap'
export const ownSize =
  'min-h-37.5 min-w-0 grow basis-full md:grow-[1.6] md:basis-0'
export const block =
  'relative flex flex-col justify-between gap-3.5 overflow-hidden px-4 py-3.5 md:px-6 md:py-5'
export const pressed = 'pressable -outline-offset-6'
export const art = 'grows absolute right-0 bottom-0 aspect-square h-[72%]'

/**
 * For the `ViewTransition` around a group's block, wherever it is: on Home, or
 * as the balance on two of its tabs. It moves from one to the other.
 */
export const groupBlock = (groupId: string) =>
  ({
    name: `group-${groupId}`,
    default: 'none',
    share: moves({
      in: 'block-moves',
      back: 'block-moves',
      narrow: 'block-narrows',
      widen: 'block-widens',
    }),
  }) as const
