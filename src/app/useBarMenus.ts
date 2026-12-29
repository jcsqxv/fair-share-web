import { useState } from 'react'
import { useLocation } from 'react-router'

/** Which of the bar's menus is open, if one is. A new page closes it. */
export function useBarMenus<Name extends string>() {
  const { key } = useLocation()
  const [open, setOpen] = useState<{ name: Name; on: string }>()
  return (name: Name) => ({
    open: open?.name === name && open.on === key,
    onOpenChange: (isOpen: boolean) =>
      setOpen(isOpen ? { name, on: key } : undefined),
  })
}
