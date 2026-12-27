import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { Button } from './button'

it('styles its child instead of adding a button with asChild', () => {
  render(
    <Button asChild variant="outline">
      <a href="/groups">Groups</a>
    </Button>,
  )
  expect(screen.getByRole('link', { name: 'Groups' })).toHaveClass('border-2')
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
