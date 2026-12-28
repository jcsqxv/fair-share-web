/**
 * The code in a pasted invite link, with or without "https://". Undefined for
 * anything that isn't a link to an invite in this app.
 */
export function inviteCode(text: string): string | undefined {
  const link = text.trim()
  const address = /^https?:\/\//i.test(link) ? link : `https://${link}`
  if (!URL.canParse(address)) return undefined
  const { host, pathname } = new URL(address)
  if (host !== window.location.host) return undefined
  return /^\/join\/([\w-]+)\/?$/.exec(pathname)?.[1]
}
