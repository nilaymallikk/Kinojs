import { it, expect, beforeEach, vi } from 'vitest'
import { demo, blank, project, state, set, split, change, end, length } from '../src/model'
vi.stubGlobal('window', {})
vi.stubGlobal('localStorage', {})
const { rough, apply, rollback, propose, timed, parseSrt, plan } = await import('../src/agent')
beforeEach(() => set({ p: demo(), past: [], future: [], sel: '', t: 0 }))
it('round trips projects and rejects dangling links', () => {
  const p = demo()
  expect(project.parse(JSON.parse(JSON.stringify(p)))).toEqual(p)
  expect(() => project.parse({ ...p, assets: [] })).toThrow()
})
it('splits, trims source offsets and undoes', () => {
  const c = state().p.clips[0]
  set({ sel: c.id, t: 3 })
  split()
  expect(state().p.clips[1].offset).toBe(3)
  expect(end(state().p.clips[0])).toBe(3)
  state().undo()
  expect(state().p.clips[0]).toEqual(c)
})
it('rejects stale, protected and locked edits', () => {
  const p = state().p,
    c = p.clips[0],
    s = propose({ zoom: 0.1 }, p, c)
  expect(() => apply(s, c.id)).toThrow()
  change(c, { name: 'Human edit' })
  expect(() => apply(s)).toThrow()
  set({ p: { ...p, locks: [1] } })
  expect(() => apply(s)).toThrow()
})
it('undo run keeps later human corrections', () => {
  const p = state().p,
    s = propose({ name: 'New title' }, p),
    u = propose({ name: 'Second' }, p)
  apply(s)
  apply(u)
  change(s.after, { name: 'Corrected' })
  rollback([s, u])
  expect(state().p.clips.at(-1)?.name).toBe('Corrected')
  expect(state().p.clips.length).toBe(p.clips.length + 1)
})
it('covers ten minutes with editable shots', () => {
  const p = blank()
  p.assets = demo().assets.slice(0, 5)
  p.assets.push({ ...demo().assets[12], duration: 600 })
  set({ p })
  const steps = rough(p)
  steps.forEach((s) => apply(s))
  expect(length(state().p)).toBe(600)
  expect(state().p.clips.filter((c) => c.lane === 1)).toHaveLength(100)
})
it('applies an explicit fix to one clip', async () => {
  const p = state().p,
    s = await plan('zoom 15%', { provider: 'Local tools', model: '', url: '' }, p.clips[0])
  apply(s[0])
  expect(state().p.clips[0].zoom).toBe(0.15)
  rollback(s)
  expect(state().p).toEqual(p)
})
it('honors SRT and voice offsets', () => {
  expect(parseSrt('1\n00:01:01,000 --> 00:01:02,500\nExample')[0]).toEqual({
    name: 'Example',
    start: 61,
    duration: 1.5,
  })
  const p = demo(),
    a = { ...p.clips[16], start: 5, offset: 2 }
  expect(timed(p, [{ word: 'Test', start: 3, end: 4 }], a)[0].after.start).toBe(6)
})
it('exports overlapping clips on parallel tracks', async () => {
  const { interchange } = await import('../src/otio')
  const p = demo()
  p.clips.push({ ...p.clips[0], id: 'overlap' })
  expect(interchange(p).tracks.children.filter((t) => t.kind === 'Video')).toHaveLength(3)
})
