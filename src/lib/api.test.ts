import { afterEach, expect, it, vi } from 'vitest'
import { getJson } from './api'

afterEach(() => vi.unstubAllGlobals())

const reply = (status: number, json: () => Promise<unknown>) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve({ ok: status < 400, status, json })),
  )

it('returns the parsed body', async () => {
  reply(200, () => Promise.resolve({ a: 1 }))
  expect(await getJson('/x', 'things')).toEqual({ a: 1 })
})

it('explains a network failure', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('down'))),
  )
  await expect(getJson('/x', 'things')).rejects.toThrow(/Could not reach the jig-board API/)
})

it('uses the error body, with a reload hint only for server errors', async () => {
  reply(404, () => Promise.resolve({ error: 'Unknown project.' }))
  await expect(getJson('/x', 'runs')).rejects.toThrow('Could not load runs (Unknown project.).')
  reply(500, () => Promise.resolve({ error: 'Broken.' }))
  await expect(getJson('/x', 'runs')).rejects.toThrow('Could not load runs (Broken.). Reload')
})

it('falls back to the status when the body is not JSON', async () => {
  reply(502, () => Promise.reject(new SyntaxError('bad')))
  await expect(getJson('/x', 'runs')).rejects.toThrow('Could not load runs (status 502). Reload')
})

it('leaves out the reload hint when the message already says it', async () => {
  reply(503, () => Promise.resolve({ error: 'Busy. Reload in a moment.' }))
  await expect(getJson('/x', 'runs')).rejects.toThrow(
    /^Could not load runs \(Busy\. Reload in a moment\.\)\.$/,
  )
})
