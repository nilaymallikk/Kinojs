import { z } from 'zod'
import { create } from 'zustand'
import socrates from '../templates/socrates/settings.json'
export const id = () => crypto.randomUUID()
export const lanes = ['Titles', 'Visuals', 'Voiceover', 'Soundtrack']
const asset = z.object({
  id: z.string(),
  name: z.string(),
  src: z.string(),
  type: z.enum(['image', 'audio', 'video']),
  duration: z.number().nonnegative(),
  credit: z.object({ url: z.string(), license: z.string(), creator: z.string() }).optional(),
  thumb: z.string().optional(),
  peaks: z.array(z.number()).optional(),
})
export type Asset = z.infer<typeof asset>
export const schema = z.object({
  id: z.string(),
  name: z.string().max(500),
  lane: z.number().int().min(0).max(3),
  asset: z.string().optional(),
  start: z.number().min(0).max(86400),
  duration: z.number().min(0.05).max(86400),
  offset: z.number().nonnegative().default(0),
  x: z.number().min(-100).max(200).default(50),
  y: z.number().min(-100).max(200).default(50),
  scale: z.number().min(0.1).max(6).default(1),
  volume: z.number().min(0).max(2).default(1),
  zoom: z.number().min(0).max(1).default(0),
  color: z
    .string()
    .regex(/^#[a-f\d]{6}$/i)
    .default('#ffffff'),
  font: z.enum(['serif', 'sans-serif', 'monospace']).default('sans-serif'),
  subtitle: z.string().default(''),
  locked: z.boolean().default(false),
  ai: z.boolean().default(false),
  animate: z.boolean().default(false),
  hidden: z.boolean().default(false),
})
export type Clip = z.infer<typeof schema>
export const project = z
  .object({
    name: z.string(),
    ratio: z.enum(['16:9', '9:16']),
    assets: z.array(asset),
    clips: z.array(schema),
    script: z.string(),
    style: z.string(),
    muted: z.array(z.number()).default([]),
    locks: z.array(z.number()).default([]),
  })
  .superRefine((p, c) => {
    if (
      new Set(p.clips.map((a) => a.id)).size !== p.clips.length ||
      p.clips.some((a) => a.lane && !p.assets.some((b) => b.id === a.asset))
    )
      c.addIssue({ code: 'custom', message: 'Missing media or duplicate clip ID' })
  })
export type Project = z.infer<typeof project>
export const styles = [
  socrates,
  ...['Archive Story', 'Modern Explainer', 'Field Notes', 'Quick Facts', 'Cinema Essay'].map(
    (name, i) => ({
      ...socrates,
      name,
      aspect: i === 3 ? '9:16' : '16:9',
      shot: [8, 5, 7, 3, 9][i],
      maxWords: [16, 12, 14, 7, 15][i],
      font: ['serif', 'sans-serif', 'monospace', 'sans-serif', 'serif'][i],
      color: ['#ffe8cb', '#a3caff', '#bbf7d0', '#ffdf63', '#ffffff'][i],
      guidance: [
        'Use dates and archival evidence',
        'Lead with a clear question and label each example',
        'Use location cards and observations',
        'Fast hook and short punchy captions',
        'Build slowly through long scenic shots',
      ][i],
    }),
  ),
]
export const clip = (c: Partial<Clip>) => schema.parse({ id: id(), ...c })
export const blank = (): Project => ({
  name: 'Untitled project',
  ratio: '16:9',
  assets: [],
  clips: [],
  script: '',
  style: 'Socrates',
  muted: [],
  locks: [],
})
const names = [
  'Hemlock',
  'Ancient Athens',
  'The assembly',
  'Prison cell',
  'Socrates',
  'The trial',
  'Aegean Sea',
  'Winter camp',
  'The teacher',
  'Delphi',
  'The debate',
  'Sunset',
  'Narration',
  'Atmosphere',
]
export const demo = (): Project => {
  const assets = 'S1 E12 S2 E1 S12 S13 E22 S3 S11 E10 S9 E24 Narration Atmosphere'
    .split(' ')
    .map((key, i): Asset => ({
      id: key,
      name: names[i],
      src: './demo/' + key + (i < 12 ? '.jpg' : '.mp3'),
      type: i < 12 ? 'image' : 'audio',
      duration: i < 12 ? 6 : 60,
    }))
  const clips = [0, 3, 4, 1, 2, 5, 7, 8, 9, 6].map((n, i) =>
    clip({
      asset: assets[n].id,
      name: names[n],
      lane: 1,
      start: i * 6,
      duration: 6,
      scale: 1.13,
      zoom: 0.08,
      ai: true,
    }),
  )
  ;['Socrates', 'The prison', 'Ancient Athens', 'The trial', 'The soldier', 'The philosopher'].forEach(
    (name, i) =>
      clips.push(
        clip({
          name,
          lane: 0,
          start: [0, 9, 19, 30, 38, 49][i],
          duration: [6, 6, 7, 5, 7, 8][i],
          subtitle: i === 0 ? 'ATHENS   •   399 BCE' : '',
          font: 'serif',
          animate: true,
          x: i === 0 ? 23 : 50,
          y: i === 0 ? 43 : 80,
          scale: i === 0 ? 1.65 : 0.85,
          color: '#fff3da',
          ai: true,
        }),
      ),
  )
  assets
    .slice(12)
    .forEach((a, i) =>
      clips.push(
        clip({
          name: a.name,
          asset: a.id,
          lane: 2 + i,
          start: 0,
          duration: 60,
          volume: i ? 0.55 : 1,
          ai: true,
        }),
      ),
    )
  return {
    ...blank(),
    name: 'The Trial of Socrates',
    assets,
    clips,
    script:
      'Athens, 399 BCE. Socrates is in prison. He could escape. Why does he choose to stay? His trial, his life as a soldier and his philosophy.',
  }
}
export const end = (c: Clip) => c.start + c.duration
export const length = (p: Project) => Math.max(0, ...p.clips.map(end))
export const fmt = (t: number) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((x) => String(x).padStart(2, '0')).join(':')
export const time = (t: number) =>
  fmt(t) + ':' + String(Math.floor(t * 30 + 0.00001) % 30).padStart(2, '0')
export const locked = (p: Project, c: Clip) => p.locks.includes(c.lane) || c.locked
export const media = (p: Project, c: Clip) => p.assets.find((a) => a.id === c.asset)
export const initial = () => {
  try {
    return project.parse(JSON.parse(localStorage.kino))
  } catch {
    return demo()
  }
}
type State = {
  p: Project
  t: number
  sel: string
  playing: boolean
  past: Project[]
  future: Project[]
  commit: (next: Project) => void
  undo: (redo?: boolean) => void
}
export const use = create<State>((set, get) => ({
  p: initial(),
  t: globalThis.localStorage?.kino ? 0 : 2.4,
  sel: '',
  playing: false,
  past: [],
  future: [],
  commit: (p) => set((s) => ({ p: project.parse(p), past: [...s.past.slice(-79), s.p], future: [] })),
  undo: (redo = false) => {
    const { p, past, future } = get(),
      next = (redo ? future : past).at(-1)
    if (next)
      set({
        p: next,
        past: redo ? [...past, p] : past.slice(0, -1),
        future: redo ? future.slice(0, -1) : [...future, p],
        playing: false,
        sel: '',
      })
  },
}))
export const state = use.getState,
  set = use.setState
export const edit = (changes: Partial<Project>) => state().commit({ ...state().p, ...changes })
export function change(c: Clip, values: Partial<Clip>) {
  let { p } = state()
  if (locked(p, c) && values.locked !== false) return
  edit({ clips: p.clips.map((a) => (a.id === c.id ? { ...a, ...values, ai: false } : a)) })
}
export function add(c: Clip) {
  const { p } = state()
  if (p.locks.includes(c.lane)) return
  edit({ clips: [...p.clips, c] })
  set({ sel: c.id, t: c.start, playing: false })
}
export function insert(a: Asset, start = state().t, lane = a.type === 'audio' ? 2 : 1) {
  add(clip({ lane, asset: a.id, name: a.name, start, duration: a.duration || 5 }))
}
export function split() {
  let { p, t, sel } = state(),
    c =
      p.clips.find((a) => a.id === sel) || p.clips.find((a) => a.lane === 1 && a.start < t && end(a) > t)
  if (!c || locked(p, c) || t - c.start < 0.05 || end(c) - t < 0.05) return
  let right = clip({
    ...c,
    id: id(),
    start: t,
    duration: end(c) - t,
    offset: c.offset + t - c.start,
    ai: false,
  })
  edit({
    clips: p.clips.flatMap((a) =>
      a.id === c.id ? [{ ...c, duration: t - c.start, ai: false }, right] : [a],
    ),
  })
  set({ sel: right.id })
}
export function remove() {
  let { p, sel } = state()
  edit({ clips: p.clips.filter((a) => a.id !== sel || locked(p, a)) })
  set({ sel: '' })
}
export const active = (c: Clip, t: number) => c.start <= t && end(c) > t && !c.hidden
