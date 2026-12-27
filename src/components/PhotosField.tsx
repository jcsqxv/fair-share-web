import { useRef, useState } from 'react'
import { XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { MOST_PHOTOS, photoTypes, pickPhotos } from './photos'

type PhotosFieldProps = {
  photos: readonly File[]
  onPhotosChange: (photos: File[]) => void
  /** How many there are already. */
  saved?: number
}

/** Takes the photos that the API will accept, and shows which they are. */
export function PhotosField({
  photos,
  onPhotosChange,
  saved = 0,
}: PhotosFieldProps) {
  const [refusals, setRefusals] = useState<readonly string[]>([])
  const input = useRef<HTMLInputElement>(null)

  function choose(files: File[]) {
    if (files.length === 0) return
    const picked = pickPhotos(files, saved + photos.length)
    setRefusals(picked.refusals)
    if (picked.photos.length > 0) onPhotosChange([...photos, ...picked.photos])
  }

  return (
    <Field
      label="Photos"
      optional
      help={`Up to ${MOST_PHOTOS}, each a JPEG, PNG or WebP of up to 5 MB${saved > 0 ? `. It has ${saved} already` : ''}`}
      error={refusals.length > 0 && refusals.join(' ')}
    >
      {(control) => (
        <>
          <input
            {...control}
            ref={input}
            type="file"
            multiple
            accept={photoTypes.join()}
            onChange={(event) => {
              choose([...(event.target.files ?? [])])
              // The same file can then be chosen again. Its own text would say
              // "no file", so it's hidden, and the names are shown below it.
              event.target.value = ''
            }}
            className="w-min cursor-pointer text-[0px] text-transparent file:mr-0 file:min-h-12 file:cursor-pointer file:border-2 file:border-solid file:border-ink file:bg-transparent file:px-5 file:text-base file:font-medium file:text-ink hover:file:bg-ink/9"
          />
          {photos.length > 0 && (
            <ul aria-label="Chosen photos">
              {photos.map((photo, index) => (
                <li
                  // Two can have the same name.
                  key={`${index}-${photo.name}`}
                  className="flex items-center gap-1 font-medium"
                >
                  <span className="min-w-0 wrap-anywhere">{photo.name}</span>
                  <Button
                    type="button"
                    variant="link"
                    className="px-3"
                    aria-label={`Remove ${photo.name}`}
                    onClick={() => {
                      setRefusals([])
                      onPhotosChange(photos.filter((_, at) => at !== index))
                      input.current?.focus()
                    }}
                  >
                    <XIcon aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Field>
  )
}
