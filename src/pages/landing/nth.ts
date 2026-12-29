import type { CSSProperties } from 'react'

/** Which one of several it is, for the styles. */
export const nth = (i: number) => ({ '--i': i }) as CSSProperties
