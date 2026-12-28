import type { ReactNode, Ref } from 'react'

import { Button } from '@/components/ui/button'
import { photoTypes, refusePhoto } from './photos'

type FileButtonProps = {
  /** For a screen reader, when the text alone doesn't say what it's for. */
  label?: string
  ref?: Ref<HTMLInputElement>
  children: ReactNode
}

type PhotoButtonProps = FileButtonProps & {
  onChoose: (photo: File) => void
  /** Gets why the file can't be used. */
  onRefuse: (reason: string) => void
}

/** Takes one photo of a type the API accepts, as soon as it's chosen. */
export function PhotoButton({
  onChoose,
  onRefuse,
  ...props
}: PhotoButtonProps) {
  return (
    <PhotosButton
      {...props}
      multiple={false}
      onChoose={([file]) => {
        if (!file) return
        const refusal = refusePhoto(file)
        if (refusal) onRefuse(refusal)
        else onChoose(file)
      }}
    />
  )
}

type PhotosButtonProps = FileButtonProps & {
  multiple?: boolean
  /** The id of what explains it. */
  describedBy?: string
  /** Gets them as they are, so also ones that can't be used. */
  onChoose: (files: File[]) => void
}

/** A file field that looks like a button. */
export function PhotosButton({
  label,
  multiple = true,
  describedBy,
  onChoose,
  ref,
  children,
}: PhotosButtonProps) {
  return (
    <Button
      asChild
      variant="outline"
      className="relative has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring"
    >
      <label>
        {children}
        <input
          ref={ref}
          type="file"
          multiple={multiple}
          accept={photoTypes.join()}
          aria-label={label}
          aria-describedby={describedBy}
          className="sr-only"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])]
            // The same file can then be chosen again.
            event.target.value = ''
            if (files.length > 0) onChoose(files)
          }}
        />
      </label>
    </Button>
  )
}
