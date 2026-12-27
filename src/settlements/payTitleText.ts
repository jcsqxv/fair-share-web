export function payTitle(name: string | undefined, isAgain: boolean): string {
  if (!name) return 'Settle up'
  return isAgain ? `New proof for ${name}` : `Pay ${name}`
}
