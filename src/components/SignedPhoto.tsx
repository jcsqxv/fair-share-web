import { useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'

type SignedPhotoProps = {
  /** A link that only works for an hour. */
  url: string
  alt: string
  /** Asks the API for a new link to the same photo. */
  onExpired: () => Promise<string | null | undefined>
  className?: string
  /** Puts the photo in something, such as a button. Left out once it fails. */
  wrap?: (photo: ReactNode) => ReactNode
  /** Takes the place of the message when it can't be loaded. */
  fallback?: ReactNode
}

/**
 * A photo from the API's storage. Every answer has a new link to it, so it
 * keeps the one it has until that stops working.
 */
export function SignedPhoto(props: SignedPhotoProps) {
  // Only what follows the "?" differs between links to the same photo.
  return <Photo key={props.url.split('?')[0]} {...props} />
}

function Photo({
  url,
  alt,
  onExpired,
  className,
  wrap,
  fallback,
}: SignedPhotoProps) {
  const [link, setLink] = useState({ url, tries: 0 })
  const [hasFailed, setHasFailed] = useState(false)

  async function renew() {
    setHasFailed(false)
    const fresh = await onExpired()
    if (fresh) setLink(({ tries }) => ({ url: fresh, tries: tries + 1 }))
    else setHasFailed(true)
  }

  if (hasFailed && fallback) return fallback
  if (hasFailed) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 p-5">
        <p className="font-medium">Couldn’t load the photo.</p>
        <Button variant="outline" onClick={() => void renew()}>
          Try again
        </Button>
      </div>
    )
  }
  const photo = (
    <img
      // So that the browser asks again, even for the same link.
      key={link.tries}
      src={link.url}
      alt={alt}
      className={className}
      onError={() => {
        if (link.tries === 0) void renew()
        else setHasFailed(true)
      }}
    />
  )
  return wrap ? wrap(photo) : photo
}
