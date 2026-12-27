import { useRef, useState } from 'react'
import { XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'

const types = ['image/jpeg', 'image/png', 'image/webp']
const MOST_BYTES = 5 * 1024 * 1024

type PhotoFieldProps = {
  label: string
  optional?: boolean
  help?: string
  photo: File | undefined
  onPhotoChange: (photo: File | undefined) => void
}

/** Takes one photo that the API will accept, and shows which it is. */
export function PhotoField({
  label,
  optional = false,
  help = 'JPEG, PNG or WebP, up to 5 MB',
  photo,
  onPhotoChange,
}: PhotoFieldProps) {
  const [refused, setRefused] = useState('')
  const input = useRef<HTMLInputElement>(null)

  function choose(file: File | undefined) {
    if (!file) return
    if (!types.includes(file.type) || file.size === 0) {
      setRefused(`Can’t use ${file.name}. Use a JPEG, PNG or WebP photo.`)
    } else if (file.size > MOST_BYTES) {
      setRefused(
        `${file.name} is too big. Use a JPEG, PNG or WebP of up to 5 MB.`,
      )
    } else {
      setRefused('')
      onPhotoChange(file)
    }
  }

  return (
    <Field label={label} optional={optional} help={help} error={refused}>
      {(control) => (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <input
            {...control}
            ref={input}
            type="file"
            accept={types.join()}
            onChange={(event) => {
              choose(event.target.files?.[0])
              // The same file can then be chosen again. Its own text would say
              // "no file", so it's hidden, and the name is shown beside it.
              event.target.value = ''
            }}
            className="w-min cursor-pointer text-[0px] text-transparent file:mr-0 file:min-h-12 file:cursor-pointer file:border-2 file:border-solid file:border-foreground file:bg-transparent file:px-5 file:text-base file:font-bold file:text-foreground hover:file:bg-hover"
          />
          {photo && (
            <span className="flex min-w-0 items-center gap-1 font-semibold">
              <span className="min-w-0 wrap-anywhere">{photo.name}</span>
              <Button
                type="button"
                variant="link"
                className="px-3"
                aria-label={`Remove ${photo.name}`}
                onClick={() => {
                  setRefused('')
                  onPhotoChange(undefined)
                  input.current?.focus()
                }}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </span>
          )}
        </div>
      )}
    </Field>
  )
}
