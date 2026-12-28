import { render } from '@testing-library/react'
import { expect, it } from 'vitest'

import { shapes } from '@/account/shapes'
import { Avatar } from './avatar'

const turned = shapes.find(({ name, turn }) => name === 'arch' && turn === 90)!

it('draws the shape, turned, and hides it from screen readers', () => {
  const { container } = render(<Avatar shape={turned} />)
  expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  const path = container.querySelector('path')
  expect(path).toHaveAttribute('d', turned.path)
  expect(path).toHaveAttribute('transform', 'rotate(90 50 50)')
})

it('sets the person apart from everyone else', () => {
  const { container, rerender } = render(<Avatar shape={turned} tone="you" />)
  expect(container.firstElementChild).toHaveClass('bg-you-icon')
  rerender(<Avatar shape={turned} />)
  expect(container.firstElementChild).toHaveClass('bg-other-icon')
})

it('keeps its place while the person is loading', () => {
  const { container } = render(<Avatar shape={undefined} tone="you" />)
  expect(container.firstElementChild).toHaveClass('bg-you-icon')
  expect(container.querySelector('path')).not.toBeInTheDocument()
})
