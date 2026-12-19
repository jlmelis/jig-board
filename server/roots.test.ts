import { expect, it } from 'vitest'
import { chooseRoots, configFilePath } from './roots'

const configPath = '/cfg/jig-board/config.json'
const base = { args: [], env: {}, configText: null, configPath, home: '/home/me' }

it('computes the config path from XDG_CONFIG_HOME or home', () => {
  expect(configFilePath({ XDG_CONFIG_HOME: '/x' }, '/h')).toBe('/x/jig-board/config.json')
  expect(configFilePath({}, '/h')).toBe('/h/.config/jig-board/config.json')
})

it('prefers arguments, then env, then config', () => {
  const configText = '{"roots":["~/c"]}'
  const env = { JIG_BOARD_ROOTS: '/e1:/e2' }
  expect(chooseRoots({ ...base, args: ['/a'], env, configText })).toEqual({
    roots: ['/a'],
    source: 'arguments',
  })
  expect(chooseRoots({ ...base, env, configText })).toEqual({
    roots: ['/e1', '/e2'],
    source: 'JIG_BOARD_ROOTS',
  })
  expect(chooseRoots({ ...base, configText })).toEqual({
    roots: ['/home/me/c'],
    source: 'config file',
  })
})

it('falls through empty sources', () => {
  const r = chooseRoots({ ...base, env: { JIG_BOARD_ROOTS: '' }, configText: '{"roots":["/c"]}' })
  expect(r.source).toBe('config file')
})

it('treats a missing or empty config as no roots without a warning', () => {
  expect(chooseRoots(base)).toEqual({ roots: [], source: 'none' })
  expect(chooseRoots({ ...base, configText: '{"roots":[]}' })).toEqual({
    roots: [],
    source: 'none',
  })
})

it('warns on invalid JSON or wrong shape', () => {
  for (const configText of ['{nope', '{"roots":"~/x"}', '{"roots":[1]}', '{}', 'null']) {
    const r = chooseRoots({ ...base, configText })
    expect(r.roots).toEqual([])
    expect(r.warning).toContain(configPath)
    expect(r.warning).not.toContain('\n')
  }
})
