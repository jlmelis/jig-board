import { expect, it } from 'vitest'
import { chooseRoots } from './roots'

const base = { args: [], env: {}, home: '/home/me' }

it('prefers arguments, then JIG_BOARD_ROOTS', () => {
  const env = { JIG_BOARD_ROOTS: '~/e1:/e2' }
  expect(chooseRoots({ ...base, args: ['/a'], env })).toEqual({
    roots: ['/a'],
    source: 'arguments',
  })
  expect(chooseRoots({ ...base, env })).toEqual({
    roots: ['/home/me/e1', '/e2'],
    source: 'JIG_BOARD_ROOTS',
  })
})

it('has no roots when neither names a folder', () => {
  expect(chooseRoots(base)).toEqual({ roots: [], source: 'none' })
  expect(chooseRoots({ ...base, args: [''], env: { JIG_BOARD_ROOTS: '::' } })).toEqual({
    roots: [],
    source: 'none',
  })
})
