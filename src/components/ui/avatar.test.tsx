import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { Avatar } from './avatar'

it.each([
  ['Ama Owusu', 'AO'],
  ['kofi', 'K'],
  ['  Esi   Adwoa  Boateng ', 'EB'],
  ['𝒜ma Owusu', '𝒜O'],
])('shows initials for %j without a photo', (name, initials) => {
  render(<Avatar name={name} />)
  expect(screen.getByText(initials)).toBeInTheDocument()
})
