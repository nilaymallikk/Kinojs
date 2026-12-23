const fs = require('node:fs'),
  { Readable } = require('node:stream')
const types = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  mov: 'video/quicktime',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
}
module.exports = (req, allowed) => {
  const file = decodeURIComponent(new URL(req.url).pathname.slice(1))
  if (!allowed(file) || !fs.existsSync(file)) return new Response(null, { status: 404 })
  const size = fs.statSync(file).size,
    range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '')
  const start = range ? Number(range[1]) : 0,
    end = range?.[2] ? Math.min(size - 1, Number(range[2])) : size - 1
  if (start > end) return new Response(null, { status: 416 })
  const headers = {
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*',
    'Content-Type': types[file.split('.').pop().toLowerCase()],
    'Content-Length': String(end - start + 1),
  }
  if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
  return new Response(
    req.method === 'HEAD' ? null : Readable.toWeb(fs.createReadStream(file, { start, end })),
    { headers, status: range ? 206 : 200 },
  )
}
