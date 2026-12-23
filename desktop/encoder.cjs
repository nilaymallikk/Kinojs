const { spawn } = require('node:child_process'),
  fs = require('node:fs'),
  path = require('node:path'),
  { createHash } = require('node:crypto')
const { app, dialog } = require('electron'),
  { run } = require('./ai.cjs')
module.exports = (window, database, local) => {
  let job
  function launch(args) {
    const proc = spawn('ffmpeg', ['-y', '-v', 'error', ...args], { cwd: job.dir })
    const work = { proc, error: '' }
    proc.stderr.on('data', (b) => (work.error = (work.error + b).slice(-800)))
    proc.stdin.on('error', () => {})
    work.done = new Promise((r) => {
      proc.on('error', (e) => {
        work.error = e.message
        r(-1)
      })
      proc.on('close', r)
    })
    job.work = work
    return work
  }
  async function begin(p, count, size) {
    if (job) throw Error('Export already running')
    const { filePath: out } = await dialog.showSaveDialog(window(), {
      defaultPath: path.basename(p.name) + '.mp4',
    })
    if (!out) return
    const enc = await run('ffmpeg', ['-hide_banner', '-encoders']),
      codec = enc.includes('libx264 ') ? 'libx264' : enc.includes('libopenh264 ') ? 'libopenh264' : null
    if (!codec) throw Error('Install FFmpeg with libx264 or OpenH264')
    const db = database(),
      dir = path.join(app.getPath('userData'), 'renders')
    fs.mkdirSync(dir, { recursive: true })
    db.exec('CREATE TABLE IF NOT EXISTS segments(hash TEXT PRIMARY KEY,used INTEGER)')
    for (const { hash } of db
      .prepare('SELECT hash FROM segments WHERE used < ?')
      .all(Date.now() - 7 * 86400000)) {
      fs.rmSync(path.join(dir, hash + '.mp4'), { force: true })
      db.prepare('DELETE FROM segments WHERE hash=?').run(hash)
    }
    const clips = p.clips
      .filter((c) => !c.hidden && !p.muted.includes(c.lane))
      .map((c) => {
        if (!c.lane) return c
        const a = p.assets.find((a) => a.id === c.asset),
          file = local(a.src)
        if (!file) throw Error('Media not authorized: ' + a.name)
        return {
          ...c,
          file,
          modified: fs.statSync(file).mtimeMs,
          audio:
            a.type === 'audio' ||
            (a.type === 'video' && db.prepare('SELECT audio FROM media WHERE src=?').get(a.src)?.audio),
        }
      })
    const tmp = out + '.' + Date.now() + '.part.mp4'
    job = { ratio: p.ratio, out, tmp, count, size, dir, clips, codec, parts: [], db }
    return out
  }
  function segment(index) {
    const j = job,
      t = index / 30,
      n = Math.min(900, j.count - index)
    const visual = j.clips
      .filter((c) => c.lane < 2 && c.start < t + n / 30 && c.start + c.duration > t)
      .map(({ id, asset, locked, ai, start, ...c }) => ({ ...c, start: start - t }))
    const hash = createHash('sha256')
      .update(JSON.stringify(['kino2', j.ratio, j.size, j.codec, n, visual]))
      .digest('hex')
    const filename = hash + '.mp4'
    j.parts.push(filename)
    j.segment = filename
    if (
      j.db.prepare('SELECT hash FROM segments WHERE hash=?').get(hash) &&
      fs.existsSync(path.join(j.dir, filename))
    ) {
      j.db.prepare('UPDATE segments SET used=? WHERE hash=?').run(Date.now(), hash)
      return n
    }
    launch([
      '-f',
      'image2pipe',
      '-framerate',
      '30',
      '-c:v',
      'mjpeg',
      '-i',
      'pipe:0',
      '-c:v',
      j.codec,
      ...(j.codec === 'libx264'
        ? ['-preset', 'veryfast', '-crf', j.size > 1080 ? '17' : '19']
        : ['-b:v', '10M']),
      '-pix_fmt',
      'yuv420p',
      'working.mp4',
    ])
    return 0
  }
  function frame(buf) {
    return new Promise((res, rej) => {
      const w = job.work
      w.proc.stdin.write(Buffer.from(buf), (err) =>
        err ? rej(Error(w.error || err.message)) : res(true),
      )
    })
  }
  async function closeSegment() {
    const j = job,
      w = j.work
    w.proc.stdin.end()
    if ((await w.done) !== 0) throw Error(w.error || 'FFmpeg failed')
    fs.renameSync(path.join(j.dir, 'working.mp4'), path.join(j.dir, j.segment))
    j.db.prepare('INSERT OR REPLACE INTO segments VALUES(?,?)').run(j.segment.slice(0, -4), Date.now())
    j.work = null
  }
  async function finish() {
    const j = job
    fs.writeFileSync(path.join(j.dir, 'join.txt'), j.parts.map((f) => 'file ' + f).join('\n'))
    const args = ['-f', 'concat', '-safe', '1', '-i', 'join.txt'],
      filters = []
    let idx = 0
    for (const c of j.clips.filter((c) => c.audio)) {
      args.push('-ss', String(c.offset), '-t', String(c.duration), '-i', c.file)
      idx++
      filters.push(
        '[' +
          idx +
          ':a]volume=' +
          Number(c.volume) +
          ',adelay=' +
          Math.round(c.start * 1000) +
          ':all=1[a' +
          idx +
          ']',
      )
    }
    if (idx)
      args.push(
        '-filter_complex',
        filters.join(';') +
          ';' +
          filters.map((_, i) => '[a' + (i + 1) + ']').join('') +
          'amix=inputs=' +
          idx +
          ':normalize=0,alimiter=limit=0.96:level=false,apad[m]',
        '-map',
        '0:v',
        '-map',
        '[m]',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
      )
    const w = launch([
      ...args,
      '-t',
      String(j.count / 30),
      '-c:v',
      'copy',
      '-movflags',
      '+faststart',
      j.tmp,
    ])
    w.proc.stdin.end()
    if ((await w.done) !== 0) throw Error(w.error || 'Join failed')
    fs.renameSync(j.tmp, j.out)
    job = null
    return j.out
  }
  async function cancel() {
    const j = job
    job = null
    if (j) {
      if (j.work) {
        j.work.proc.kill()
        await j.work.done
      }
      fs.rmSync(j.tmp, { force: true })
      fs.rmSync(path.join(j.dir, 'working.mp4'), { force: true })
    }
  }
  return { begin, segment, frame, closeSegment, finish, cancel }
}
