import type { Shape } from '@/account/shapes'

type ShapeArtProps = { shape: Shape; className: string }

/** A person's shape on its own. Give it a size and a fill. */
export function ShapeArt({ shape, className }: ShapeArtProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={className}>
      <path
        fillRule="evenodd"
        d={shape.path}
        transform={`rotate(${shape.turn} 50 50)`}
      />
    </svg>
  )
}
