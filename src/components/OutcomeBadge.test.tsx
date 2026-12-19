// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import OutcomeBadge from './OutcomeBadge'

it('renders label and tone', () => {
  render(<OutcomeBadge outcome="publish_error" />)
  const el = screen.getByText('publish error')
  expect(el.className).toContain('text-bad')
})

it('renders in progress for null', () => {
  render(<OutcomeBadge outcome={null} />)
  expect(screen.getByText('in progress').className).toContain('text-muted')
})
