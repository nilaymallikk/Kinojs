import React, { useEffect, useRef, useState } from 'react'
import {
  Scissors,
  Copy,
  Trash2,
  Magnet,
  Minus,
  Plus,
  Scan,
  Lock,
  LockOpen,
  Eye,
  EyeOff,
  Type,
  Video,
  Mic,
  Music2,
  Undo2,
  Redo2,
  Volume2,
  VolumeX,
  MousePointer2,
} from 'lucide-react'
import {
  use,
  set,
  state,
  edit,
  clip,
  id,
  add,
  locked,
  change,
  remove,
  split,
  insert,
  Clip,
  media,
  end,
  length,
  fmt,
  lanes,
} from './model'
import { path, waveform } from './render'
const pics = new Map<string, HTMLImageElement>(),
  waves = new Map<string, number[]>()
const heights = [35, 66, 45, 45],
  top = (i: number) => 31 + heights.slice(0, i).reduce((s, n) => s + n, 0)
const tint = ['#bba0ff', '#93b6fc', '#58d9be', '#77afff'],
  bg = ['#48366f', '#273c64', '#133e3b', '#1e365b']
export function Timeline({ inspect, marker }: { inspect: () => void; marker?: number }) {
  const { p, t, sel, undo, past, future } = use(),
    [zoom, Z] = useState(1),
    [snap, S] = useState(true),
    [w, W] = useState(900),
    [rev, R] = useState(0)
  const viewport = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    drag = useRef<any>(null),
    [temp, D] = useState<Clip>()
  const span = Math.max(15, length(p)),
    unit = Math.min(200, Math.max(0.015, ((w - 25) * zoom) / span)),
    width = Math.max(w, span * unit + 25)
  const refresh = () => R((n) => n + 1)
  useEffect(() => {
    const resize = new ResizeObserver(([e]) => W(e.contentRect.width))
    resize.observe(viewport.current!)
    return () => resize.disconnect()
  }, [])
  useEffect(() => {
    for (const a of p.assets) {
      const src = a.type === 'image' ? path(a.src) : a.thumb
      if (src && !pics.has(a.src)) {
        const im = new Image()
        im.onload = refresh
        im.src = src
        pics.set(a.src, im)
      }
      if (a.type === 'audio' && !waves.has(a.src)) {
        waves.set(a.src, [])
        waveform(a)
          .then((data) => {
            if (data) {
              waves.set(a.src, data)
              refresh()
            }
          })
          .catch(() => {})
      }
    }
  }, [p.assets])
  const left = viewport.current?.scrollLeft || 0
  useEffect(() => {
    let v = viewport.current!
    if (state().playing && (t * unit < left || t * unit > left + w - 10))
      v.scrollLeft = Math.max(0, t * unit - 25)
  }, [t, unit])
  useEffect(() => {
    const cv = canvas.current!,
      g = cv.getContext('2d')!,
      d = devicePixelRatio
    cv.width = w * d
    cv.height = top(4) * d
    g.scale(d, d)
    g.translate(-left, 0)
    const step =
      [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600, 7200].find(
        (a) => a * unit >= 70,
      ) || 14400
    g.font = '10px Inter Variable'
    g.fillStyle = '#93949e'
    for (let i = Math.floor(left / unit / step); i * step * unit <= left + w; i++) {
      const x = i * step * unit
      g.fillText(step < 1 ? (i * step).toFixed(2) : fmt(i * step), x + 3, 17)
      for (let k = 0; k < 5; k++) g.fillRect(x + (step * unit * k) / 5, 23, k ? 1 : 1.5, k ? 3 : 6)
    }
    heights.forEach((h, i) => {
      g.fillStyle = '#1a1b20'
      g.fillRect(left, top(i), w, h - 3)
    })
    for (let orig of p.clips) {
      let c = temp?.id === orig.id ? temp : orig,
        l = c.lane,
        x = c.start * unit,
        y = top(l) + 1,
        b = Math.max(2, c.duration * unit - 2),
        h = heights[l] - 5
      if (x + b < left || x > left + w) continue
      g.save()
      g.globalAlpha = p.muted.includes(l) || c.hidden ? 0.35 : 1
      g.beginPath()
      g.roundRect(x + 1, y, b, h, 5)
      g.fillStyle = bg[l]
      g.fill()
      g.clip()
      const a = media(p, c),
        im = a && pics.get(a.src)
      if (l === 1 && im?.naturalWidth) {
        let tile = ((h - 19) * im.width) / im.height
        for (
          let j = x + Math.max(0, Math.floor((left - x) / tile)) * tile;
          j < x + b && j < left + w;
          j += tile
        )
          g.drawImage(im, j, y + 19, tile + 0.5, h - 19)
      }
      if (l >= 2 && a) {
        let data = waves.get(a.src) || []
        g.fillStyle = tint[l]
        for (let j = Math.max(0, Math.floor(left - x)); j < b && x + j < left + w; j += 2) {
          let v = data[Math.floor(((c.offset + j / unit) / a.duration) * data.length)] || 0
          let bar = Math.min(h - 18, 1 + Math.sqrt(v) * 26)
          g.fillRect(x + j, y + 17 + (h - 17 - bar) / 2, 1.4, bar)
        }
      }
      g.fillStyle = tint[l]
      g.font = '500 11px Inter Variable'
      g.fillText(
        (c.ai ? '✦  ' : '') + (c.locked ? '🔒 ' : '') + c.name,
        Math.max(x, left) + 7,
        y + (l === 0 ? 20 : 13),
      )
      if (c.id === sel || c.id === temp?.id) {
        g.strokeStyle = '#f3efff'
        g.lineWidth = 3
        g.stroke()
        for (const edge of [x + 3, x + b - 5]) {
          g.fillStyle = 'white'
          g.fillRect(edge, y + h / 2 - 6, 3, 12)
        }
      }
      g.restore()
    }
    if (marker !== undefined) {
      const mx = marker * unit
      g.fillStyle = '#af8bff'
      g.fillRect(mx, 1, 2, top(4))
      g.fillRect(mx, 0, 30, 18)
      g.fillStyle = '#130e24'
      g.fillText('✦ AI', mx + 4, 13)
    }
    const x = t * unit
    g.fillStyle = '#ff656e'
    g.fillRect(x - 0.8, 9, 1.6, top(4))
    g.beginPath()
    g.moveTo(x - 6, 1)
    g.lineTo(x + 6, 1)
    g.lineTo(x + 6, 10)
    g.lineTo(x, 16)
    g.lineTo(x - 6, 10)
    g.fill()
  }, [w, p, t, sel, temp, rev, left, unit, marker])
  function locate(e: React.MouseEvent) {
    const r = canvas.current!.getBoundingClientRect(),
      s = Math.max(0, (e.clientX - r.left + left) / unit),
      y = e.clientY - r.top,
      l = heights.findIndex((_, i) => y >= top(i) && y < top(i + 1))
    const c = p.clips.findLast((a) => a.lane === l && a.start <= s && end(a) >= s)
    return {
      s,
      l,
      c,
      mode:
        c && unit * c.duration > 16
          ? (s - c.start) * unit < 7
            ? 'left'
            : (end(c) - s) * unit < 7
              ? 'right'
              : 'move'
          : 'move',
    }
  }
  const selected = p.clips.find((a) => a.id === sel)
  function toggle(key: 'muted' | 'locks', i: number) {
    edit({ [key]: p[key].includes(i) ? p[key].filter((n) => n !== i) : [...p[key], i] })
  }
  return (
    <section className="timeline">
      <div className="row toolbar">
        <button title="Undo" disabled={!past.length} onClick={() => undo()}>
          <Undo2 />
        </button>
        <button title="Redo" disabled={!future.length} onClick={() => undo(true)}>
          <Redo2 />
        </button>
        <i />
        <button className="purple" title="Select clips" onClick={() => set({ sel: '' })}>
          <MousePointer2 />
        </button>
        <button title="Split at playhead (S)" onClick={split}>
          <Scissors />
        </button>
        <button
          title="Duplicate"
          disabled={!selected || locked(p, selected)}
          onClick={() =>
            selected && add(clip({ ...selected, id: id(), start: end(selected), ai: false }))
          }
        >
          <Copy />
        </button>
        <button title="Delete" disabled={!selected || locked(p, selected)} onClick={remove}>
          <Trash2 />
        </button>
        <i />
        <button className={snap ? 'purple' : ''} title="Snap to cuts" onClick={() => S(!snap)}>
          <Magnet />
        </button>
        <div className="grow" />
        <span className="muted">30 fps</span>
        <i />
        <button title="Fit timeline" onClick={() => Z(1)}>
          <Scan />
        </button>
        <button title="Zoom out" onClick={() => Z(Math.max(1, zoom / 1.5))}>
          <Minus />
        </button>
        <input
          aria-label="Timeline zoom"
          type="range"
          min="0"
          max={Math.max(4, Math.log2(span / 5))}
          step=".05"
          value={Math.log2(zoom)}
          onChange={(e) => Z(2 ** +e.target.value)}
        />
        <button title="Zoom in" onClick={() => Z(Math.min(zoom * 1.5, span))}>
          <Plus />
        </button>
      </div>
      <div className="row tracks">
        <div className="labels">
          {lanes.map((label, i) => {
            let Icon = [Type, Video, Mic, Music2][i],
              L = p.locks.includes(i) ? Lock : LockOpen,
              E = p.muted.includes(i) ? (i < 2 ? EyeOff : VolumeX) : i < 2 ? Eye : Volume2
            return (
              <div className="row" key={label} style={{ height: heights[i] }}>
                <Icon style={{ color: tint[i] }} />
                <span className="grow">{label}</span>
                <button title="Lock track" onClick={() => toggle('locks', i)}>
                  <L />
                </button>
                <button title="Toggle track" onClick={() => toggle('muted', i)}>
                  <E />
                </button>
              </div>
            )
          })}
        </div>
        <div className="scroll grow" ref={viewport} onScroll={refresh}>
          <div style={{ width }}>
            <canvas
              ref={canvas}
              style={{ position: 'sticky', left: 0, width: w, height: top(4), touchAction: 'none' }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const a = p.assets.find((a) => a.id === e.dataTransfer.getData('asset'))
                let { s, l } = locate(e)
                if (a) insert(a, s, a.type === 'audio' ? (l === 3 ? 3 : 2) : 1)
              }}
              onPointerDown={(e) => {
                let q = locate(e)
                e.currentTarget.setPointerCapture(e.pointerId)
                drag.current = q
                set({ playing: false, sel: q.c?.id || '', t: Math.min(length(p), q.s) })
                if (q.c) inspect()
              }}
              onPointerMove={(e) => {
                const { s, c, mode } = locate(e),
                  q = drag.current
                e.currentTarget.style.cursor = c ? (mode === 'move' ? 'grab' : 'ew-resize') : 'crosshair'
                if (!q) return
                if (!q.c) {
                  set({ t: Math.min(length(p), s) })
                  return
                }
                const a: Clip = q.c
                if (locked(p, a)) return
                let delta = s - q.s
                if (snap) {
                  let markers = [
                    0,
                    ...p.clips.filter((b) => b.id !== a.id).flatMap((b) => [b.start, end(b)]),
                  ]
                  let diff = markers
                    .flatMap((m) =>
                      (q.mode === 'move'
                        ? [a.start, end(a)]
                        : [q.mode === 'left' ? a.start : end(a)]
                      ).map((v) => m - v - delta),
                    )
                    .sort((a, b) => Math.abs(a) - Math.abs(b))[0]
                  if (Math.abs(diff) * unit < 6) delta += diff
                }
                const src = media(p, a),
                  max = src && src.type !== 'image' ? src.duration - a.offset : 86400
                if (q.mode === 'left') {
                  delta = Math.min(
                    a.duration - 0.06,
                    Math.max(-a.start, src && src.type !== 'image' ? -a.offset : -a.start, delta),
                  )
                  D({
                    ...a,
                    start: a.start + delta,
                    duration: a.duration - delta,
                    offset: Math.max(0, a.offset + delta),
                  })
                } else if (q.mode === 'right')
                  D({ ...a, duration: Math.max(0.06, Math.min(max, a.duration + delta)) })
                else D({ ...a, start: Math.max(0, a.start + delta) })
              }}
              onPointerUp={() => {
                if (temp && drag.current?.c) change(drag.current.c, temp)
                D(undefined)
                drag.current = null
              }}
              onPointerCancel={() => {
                D(undefined)
                drag.current = null
              }}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
