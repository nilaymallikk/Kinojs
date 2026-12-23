import { Clip, Project, lanes, end, length, media } from './model'
// Preserve overlaps as parallel OTIO tracks. All timings use the project frame rate.
const time = (seconds: number) => ({
  OTIO_SCHEMA: 'RationalTime.1',
  value: Math.round(seconds * 30),
  rate: 30,
})
const range = (start: number, duration: number) => ({
  OTIO_SCHEMA: 'TimeRange.1',
  start_time: time(start),
  duration: time(duration),
})
export function interchange(p: Project) {
  const tracks = []
  for (const i of [3, 2, 1, 0]) {
    const rows: Clip[][] = []
    for (const c of p.clips.filter((c) => c.lane === i).sort((a, b) => a.start - b.start)) {
      let row = rows.find((r) => end(r.at(-1)!) <= c.start)
      if (!row) {
        row = []
        rows.push(row)
      }
      row.push(c)
    }
    for (const row of rows) {
      let at = 0
      const children = []
      for (const c of row) {
        const a = media(p, c)
        if (c.start > at) children.push({ OTIO_SCHEMA: 'Gap.1', source_range: range(0, c.start - at) })
        const ref = a
          ? {
              OTIO_SCHEMA: 'ExternalReference.1',
              target_url: a.src.startsWith('/')
                ? 'file://' + a.src.split('/').map(encodeURIComponent).join('/')
                : a.src,
              available_range: range(0, a.type === 'image' ? c.offset + c.duration : a.duration),
            }
          : { OTIO_SCHEMA: 'MissingReference.1' }
        children.push({
          OTIO_SCHEMA: 'Clip.2',
          name: c.name,
          enabled: !c.hidden,
          source_range: range(c.offset, c.duration),
          media_references: { DEFAULT_MEDIA: ref },
          active_media_reference_key: 'DEFAULT_MEDIA',
          metadata: { kinojs: { ...c } },
        })
        at = end(c)
      }
      tracks.push({
        OTIO_SCHEMA: 'Track.1',
        kind: i < 2 ? 'Video' : 'Audio',
        name: lanes[i],
        enabled: !p.muted.includes(i),
        children,
      })
    }
  }
  return {
    OTIO_SCHEMA: 'Timeline.1',
    name: p.name,
    global_start_time: time(0),
    tracks: { OTIO_SCHEMA: 'Stack.1', children: tracks },
    metadata: { kinojs: { ratio: p.ratio, duration: length(p) } },
  }
}
