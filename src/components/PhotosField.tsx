import {
  useId,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'

import { ChosenPhoto } from './ChosenPhoto'
import { PhotosButton } from './PhotoButton'
import { MOST_PHOTOS, pickPhotos } from './photos'

type PhotosFieldProps = {
  photos: readonly File[]
  onPhotosChange: Dispatch<SetStateAction<readonly File[]>>
  /** How many there are already. */
  saved?: number
}

/** Takes the photos that the API will accept, and shows which they are. */
export function PhotosField({
  photos,
  onPhotosChange,
  saved = 0,
}: PhotosFieldProps) {
  const id = useId()
  const [refusals, setRefusals] = useState<readonly string[]>([])
  const input = useRef<HTMLInputElement>(null)

  function choose(files: File[]) {
    const picked = pickPhotos(files, saved + photos.length)
    setRefusals(picked.refusals)
    if (picked.photos.length > 0) onPhotosChange([...photos, ...picked.photos])
  }
  const remove = (photo: File) =>
    onPhotosChange((all) => all.filter((one) => one !== photo))

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p id={id} className="min-w-0 flex-[1_1_12rem] text-muted-foreground">
          Up to {MOST_PHOTOS} photos
          {saved > 0 && `. It has ${saved} already`}
        </p>
        <PhotosButton ref={input} describedBy={id} onChoose={choose}>
          Add photos
        </PhotosButton>
      </div>
      {refusals.length > 0 && (
        <p
          role="alert"
          className="mt-3 font-medium wrap-anywhere text-problem-text"
        >
          {refusals.join(' ')}
        </p>
      )}
      {photos.length > 0 && (
        <ul aria-label="Chosen photos" className="mt-2">
          {photos.map((photo, index) => (
            <li
              // Two can have the same name.
              key={`${index}-${photo.name}`}
            >
              <ChosenPhoto
                photo={photo}
                onRemove={() => {
                  setRefusals([])
                  remove(photo)
                  input.current?.focus()
                }}
                onRefuse={(reason) => {
                  setRefusals((before) => [...before, reason])
                  remove(photo)
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
