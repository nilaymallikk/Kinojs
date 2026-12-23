const { app, BrowserWindow, ipcMain, dialog, protocol } = require('electron')
const fs = require('node:fs'),
  path = require('node:path'),
  { spawn } = require('node:child_process'),
  { DatabaseSync } = require('node:sqlite'),
  ai = require('./ai.cjs')
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'kino',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true },
  },
])
let win, db
const ext = /\.(mp4|webm|mov|mkv|m4v|mp3|wav|m4a|ogg|flac|aac|png|jpe?g|webp|avif)$/i
const allowed = (s) =>
  typeof s === 'string' && ext.test(s) && db.prepare('SELECT src FROM media WHERE src=?').get(s)
const local = (s) =>
  /^\.\/demo\/[\w-]+\.(jpg|mp3)$/.test(s)
    ? path.join(__dirname, '../dist', s).replace('/app.asar/', '/app.asar.unpacked/')
    : allowed(s)
      ? s
      : null
async function asset(src) {
  if (!ext.test(src) || !fs.statSync(src).isFile()) throw Error('Unsupported file')
  const type = /\.(png|jpe?g|webp|avif)$/i.test(src)
    ? 'image'
    : /\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(src)
      ? 'audio'
      : 'video'
  let duration = 5,
    hasAudio = false
  if (type !== 'image') {
    const info = JSON.parse(
      await ai.run('ffprobe', [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_type:format=duration',
        '-of',
        'json',
        src,
      ]),
    )
    duration = Number(info.format.duration)
    hasAudio = info.streams.some((x) => x.codec_type === 'audio')
  }
  db.prepare('INSERT OR REPLACE INTO media VALUES(?,?,?)').run(src, duration, Number(hasAudio))
  return { id: crypto.randomUUID(), src, name: path.basename(src), duration, type }
}
async function pick(folder) {
  const { filePaths } = await dialog.showOpenDialog(win, {
    properties: folder ? ['openDirectory'] : ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Media and scripts',
        extensions: [
          'mp4',
          'mov',
          'mkv',
          'm4v',
          'webm',
          'png',
          'jpg',
          'jpeg',
          'avif',
          'webp',
          'mp3',
          'wav',
          'm4a',
          'ogg',
          'flac',
          'aac',
          'md',
          'txt',
          'srt',
        ],
      },
    ],
  })
  if (!filePaths.length) return
  const files = folder
    ? fs
        .readdirSync(filePaths[0], { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => path.join(e.parentPath, e.name))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    : filePaths
  const script = files
    .filter((s) => /\.(md|txt|srt)$/i.test(s))
    .sort((a, b) => Number(/script/i.test(b)) - Number(/script/i.test(a)))[0]
  const assets = [],
    errors = []
  for (const f of files.filter((s) => ext.test(s)))
    try {
      assets.push(await asset(f))
    } catch {
      errors.push(path.basename(f))
    }
  return {
    assets,
    script: script ? fs.readFileSync(script, 'utf8').slice(0, 500000) : '',
    errors,
    name: folder ? path.basename(filePaths[0]) : '',
  }
}
async function save(name, content) {
  const { filePath } = await dialog.showSaveDialog(win, { defaultPath: path.basename(name) })
  if (filePath) {
    fs.writeFileSync(filePath, content)
    return filePath
  }
}
async function open() {
  const {
    filePaths: [f],
  } = await dialog.showOpenDialog(win, { filters: [{ name: 'Kinojs', extensions: ['json'] }] })
  if (!f) return
  const p = JSON.parse(fs.readFileSync(f, 'utf8'))
  for (const a of p.assets)
    if (path.isAbsolute(a.src) && ext.test(a.src) && !allowed(a.src)) {
      if (
        (
          await dialog.showMessageBox(win, {
            message: 'Allow this project to load local media?',
            detail: p.assets
              .map((x) => x.src)
              .join('\n')
              .slice(0, 2000),
            buttons: ['Cancel', 'Allow'],
          })
        ).response !== 1
      )
        return
      for (const b of p.assets) if (path.isAbsolute(b.src) && ext.test(b.src)) await asset(b.src)
      break
    }
  return p
}
const encoder = require('./encoder.cjs')(
  () => win,
  () => db,
  local,
)
const cancel = encoder.cancel
let worker
async function transcription(src, model) {
  const file = local(src)
  if (!file || !['small', 'small.en', 'base', 'medium'].includes(model))
    throw Error('Select a supported audio file and model')
  if (worker) throw Error('Transcription already running')
  const script = app.isPackaged
    ? path.join(process.resourcesPath, 'worker/transcribe.py')
    : path.join(__dirname, '../worker/transcribe.py')
  let input = file
  if (file.includes('app.asar/')) {
    input = path.join(app.getPath('userData'), 'demo.mp3')
    fs.copyFileSync(file, input)
  }
  const words = []
  return new Promise((resolve, reject) => {
    worker = spawn('uv', ['run', '--script', script, input, model], { detached: true })
    let errors = ''
    worker.on('error', reject)
    worker.stderr.on('data', (data) => (errors = (errors + data).slice(-500)))
    require('node:readline')
      .createInterface({ input: worker.stdout })
      .on('line', (line) => {
        try {
          const msg = JSON.parse(line)
          words.push(...msg.words)
          win.webContents.send('progress', msg.progress)
        } catch {}
      })
    worker.on('close', (code) => {
      worker = null
      code === 0 ? resolve(words) : reject(Error(errors || 'Transcription stopped'))
    })
  })
}
function stopTranscription() {
  if (worker)
    try {
      process.kill(-worker.pid, 'SIGTERM')
    } catch {}
}
const actions = {
  stream: (con, prompt, run) =>
    ai.stream(con, prompt, (cmd) => win.webContents.send('step', { run, cmd })),
  commons: require('./commons.cjs').commons,
  acquire: (key) => require('./commons.cjs').acquire(key, asset),
  pick,
  open,
  save,
  ...encoder,
  transcription,
  stopTranscription,
  thumbnail: (name, data) => save(name + '.png', Buffer.from(data.split(',')[1], 'base64')),
  models: ai.models,
  ask: ai.ask,
  stop: ai.stop,
  store: ai.store,
  voice: async (...args) => asset(await ai.voice(...args)),
  skill: async () => {
    let {
      filePaths: [f],
    } = await dialog.showOpenDialog(win, { filters: [{ name: 'Skill', extensions: ['md'] }] })
    if (f) return fs.readFileSync(f, 'utf8').slice(0, 20000)
  },
  bridge: () => ({
    command: process.env.APPIMAGE || process.execPath,
    args: process.env.APPIMAGE ? ['--kinojs-mcp'] : [path.join(__dirname, 'mcp.cjs')],
    env: {
      ...(process.env.APPIMAGE ? {} : { ELECTRON_RUN_AS_NODE: '1' }),
      KINO_SOCKET: path.join(app.getPath('userData'), 'editor.sock'),
    },
  }),
}
if (process.argv.includes('--kinojs-mcp')) {
  require('./mcp.cjs')
  process.stdin.once('end', () => app.quit())
} else if (!app.requestSingleInstanceLock()) app.quit()
else
  app.whenReady().then(async () => {
    db = new DatabaseSync(path.join(app.getPath('userData'), 'library.sqlite'))
    db.exec('CREATE TABLE IF NOT EXISTS media(src TEXT PRIMARY KEY,duration REAL,audio INTEGER)')
    protocol.handle('kino', (req) => require('./media.cjs')(req, allowed))
    win = new BrowserWindow({
      width: 1500,
      height: 940,
      minWidth: 1040,
      minHeight: 680,
      backgroundColor: '#101115',
      autoHideMenuBar: true,
      webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false },
    })
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    ipcMain.handle('kino', (e, k, ...args) => {
      if (e.senderFrame !== win.webContents.mainFrame || !Object.hasOwn(actions, k))
        throw Error('Invalid operation')
      return actions[k](...args)
    })
    const socket = actions.bridge().env.KINO_SOCKET
    fs.rmSync(socket, { force: true })
    require('node:net')
      .createServer((conn) => {
        let buf = ''
        conn.on('error', () => {})
        conn.on('data', (data) => {
          buf += data
          if (buf.length > 20000) return conn.destroy()
          if (buf.includes('\n'))
            try {
              win.webContents.send('agent', JSON.parse(buf))
              conn.end('Submitted for review')
            } catch {
              conn.destroy()
            }
        })
      })
      .listen(socket, () => fs.chmodSync(socket, 0o600))
    await win.loadFile(path.join(__dirname, '../dist/index.html'))
    if (!app.isPackaged && process.env.KINO_TEST) require('./smoke.cjs')(win, actions, app)
  })
app.on('window-all-closed', () => {
  cancel()
  stopTranscription()
  ai.stop()
  app.quit()
})
