import { motion } from './motion'
import { active, media, length, Project, Clip, Asset } from './model'
export const api = (window as any).kino
export const call = async (op: string, ...args: any[]) => {
  if (!api) throw Error('Open the Kinojs desktop app for this feature')
  return api.call(op, ...args)
}
const pool = new Map<string, HTMLImageElement | HTMLVideoElement | HTMLAudioElement>()
export const path = (s: string) => (s.startsWith('/') ? 'kino://media/' + encodeURIComponent(s) : s)
function source(c: Clip, a: Asset, cache = pool) {
  let element = cache.get(c.id)
  if (!element || element.dataset.src !== a.src) {
    if (element instanceof HTMLMediaElement) element.pause()
    element = a.type === 'image' ? new Image() : document.createElement(a.type)
    if (a.src.startsWith('/')) element.crossOrigin = 'anonymous'
    element.dataset.src = a.src
    element.src = path(a.src)
    cache.set(c.id, element)
  }
  return element
}
export function title(g: CanvasRenderingContext2D, c: Clip) {
  const { width: w, height: h } = g.canvas,
    x = (w * c.x) / 100,
    y = (h * c.y) / 100,
    u = Math.min(w, h),
    sz = u * 0.082 * c.scale
  g.save()
  g.translate(x, y)
  g.fillStyle = c.color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.shadowColor = '#000'
  g.shadowBlur = u * 0.016
  g.shadowOffsetY = u * 0.004
  g.font = sz + 'px ' + c.font
  const rows: string[] = []
  for (let l of c.name.split('\n')) {
    let row = ''
    for (const word of l.split(' ')) {
      if (row && g.measureText(row + ' ' + word).width > w * 0.89) {
        rows.push(row)
        row = ''
      }
      row += (row ? ' ' : '') + word
    }
    rows.push(row)
  }
  rows.forEach((l, i) => g.fillText(l, 0, sz * 1.2 * (i - (rows.length - 1) / 2), w * 0.94))
  if (c.subtitle) {
    g.font = '600 ' + sz * 0.21 + 'px sans-serif'
    g.fillStyle = '#f0cf91'
    g.letterSpacing = sz * 0.048 + 'px'
    g.fillText(c.subtitle, 0, -sz * 0.78, w * 0.85)
  }
  g.restore()
}
export function draw(g: CanvasRenderingContext2D, p: Project, t: number, play = false, cache = pool) {
  const { width: w, height: h } = g.canvas
  g.fillStyle = '#08080a'
  g.fillRect(0, 0, w, h)
  const visible = p.clips.filter((c) => active(c, t) && !p.muted.includes(c.lane))
  for (const [id, e] of cache)
    if (!visible.some((c) => c.id === id)) {
      if (e instanceof HTMLMediaElement) e.pause()
      cache.delete(id)
    }
  for (const c of visible.filter((c) => c.lane)) {
    const a = media(p, c)
    if (!a) continue
    const el = source(c, a, cache)
    if (el instanceof HTMLMediaElement) {
      el.volume = Math.min(1, c.volume)
      const pos = t - c.start + c.offset
      if (cache === pool) {
        if (Math.abs(el.currentTime - pos) > (play ? 0.18 : 0.015)) el.currentTime = pos
        if (play && el.paused && !el.ended) el.play().catch(() => {})
        if (!play) el.pause()
      }
      if (!(el instanceof HTMLVideoElement) || el.readyState < 2) continue
    }
    const iw = el instanceof HTMLImageElement ? el.naturalWidth : el.videoWidth,
      ih = el instanceof HTMLImageElement ? el.naturalHeight : el.videoHeight
    if (!iw) continue
    const k = Math.max(w / iw, h / ih) * c.scale * (1 + c.zoom * motion((t - c.start) / c.duration).push)
    g.drawImage(el, (w * c.x) / 100 - (iw * k) / 2, (h * c.y) / 100 - (ih * k) / 2, iw * k, ih * k)
  }
  visible
    .filter((c) => !c.lane)
    .forEach((c) => {
      g.save()
      if (c.animate) {
        const fx = motion((t - c.start) / c.duration)
        g.globalAlpha = fx.opacity
        g.translate(0, fx.lift * h * 0.04)
      }
      title(g, c)
      g.restore()
    })
}
const wait = (el: EventTarget, event: string) =>
  new Promise<void>((resolve, reject) => {
    let timeout = setTimeout(() => done(false), 15000)
    const done = (ok: boolean) => {
        clearTimeout(timeout)
        el.removeEventListener(event, yes)
        el.removeEventListener('error', no)
        ok ? resolve() : reject(Error('Media could not be decoded. Check the source file.'))
      },
      yes = () => done(true),
      no = () => done(false)
    el.addEventListener(event, yes)
    el.addEventListener('error', no)
  })
export async function frame(canvas: HTMLCanvasElement, p: Project, t: number, cache = new Map()) {
  await Promise.all(
    p.clips
      .filter((c) => c.lane === 1 && active(c, t) && !p.muted.includes(1))
      .map(async (c) => {
        let el = source(c, media(p, c)!, cache)
        if (el instanceof HTMLImageElement) {
          if (!el.naturalWidth) await el.decode()
        } else {
          if (el.readyState < 2) await wait(el, 'loadeddata')
          let pos = Math.min(el.duration - 0.001, t - c.start + c.offset)
          if (Math.abs(pos - el.currentTime) > 0.001) {
            el.currentTime = pos
            await wait(el, 'seeked')
          }
        }
      }),
  )
  draw(canvas.getContext('2d')!, { ...p, clips: p.clips.filter((c) => c.lane < 2) }, t, false, cache)
}
export async function render(
  p: Project,
  size: number,
  progress: (n: number) => void,
  signal: AbortSignal,
) {
  const canvas = document.createElement('canvas'),
    wide = p.ratio === '16:9',
    big = Math.round((size * 16) / 9)
  canvas.width = wide ? big : size
  canvas.height = wide ? size : big
  const count = Math.ceil(length(p) * 30),
    cache = new Map()
  if (!count) throw Error('Add clips first')
  const output = await call('begin', p, count, size)
  if (!output) return
  try {
    for (let i = 0; i < count; i++) {
      if (signal.aborted) throw Error('Export cancelled')
      if (i % 900 === 0) {
        const skip = await call('segment', i)
        if (skip) {
          i += skip - 1
          progress((i + 1) / count)
          continue
        }
      }
      await frame(canvas, p, i / 30, cache)
      const jpeg = await new Promise<Blob>((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej(Error('Encoding failed'))), 'image/jpeg', 0.96),
      )
      await call('frame', await jpeg.arrayBuffer())
      if (i % 900 === 899 || i === count - 1) await call('closeSegment')
      if (i % 5 === 0) progress((i + 1) / count)
    }
    return await call('finish')
  } catch (e) {
    await call('cancel')
    throw e
  }
}
export async function probe(a: Asset) {
  if (a.type === 'image') return a
  try {
    const el = document.createElement(a.type)
    el.src = path(a.src)
    await wait(el, 'loadeddata')
    if (Number.isFinite(el.duration)) a.duration = el.duration
    if (el instanceof HTMLVideoElement) {
      let cv = document.createElement('canvas')
      cv.width = 200
      cv.height = 112
      cv.getContext('2d')!.drawImage(el, 0, 0, 200, 112)
      a.thumb = cv.toDataURL('image/jpeg')
    }
  } catch {
    if (!a.duration) throw Error('Unsupported media: ' + a.name)
  }
  return a
}
export async function waveform(a: Asset) {
  if (a.peaks || a.type !== 'audio' || a.duration > 900) return
  const ctx = new AudioContext({ sampleRate: 8000 })
  try {
    const buf = await ctx.decodeAudioData(await (await fetch(path(a.src))).arrayBuffer()),
      data = buf.getChannelData(0),
      n = Math.ceil(data.length / 1600)
    return Array.from({ length: 1600 }, (_, i) => {
      let peak = 0
      for (let j = i * n; j < (i + 1) * n && j < data.length; j += 3)
        peak = Math.max(peak, Math.abs(data[j]))
      return peak
    })
  } finally {
    await ctx.close()
  }
}
