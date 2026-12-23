const fs = require('node:fs'),
  path = require('node:path')
const { app } = require('electron')
const headers = { 'user-agent': 'Kinojs/0.1 (local documentary editor)' }
const records = new Map()
async function image(url) {
  if (new URL(url).origin !== 'https://upload.wikimedia.org') throw Error('Unrecognized media host')
  const r = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(30000) })
  if (
    !r.ok ||
    !['image/jpeg', 'image/png'].includes(r.headers.get('content-type')) ||
    Number(r.headers.get('content-length')) > 30000000
  )
    throw Error('Cannot download this image (' + r.status + ')')
  return Buffer.from(await r.arrayBuffer())
}
async function commons(query) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrsearch: query,
    gsrnamespace: '6',
    gsrlimit: '10',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|mime|size',
    iiurlwidth: '330',
  })
  const r = await fetch('https://commons.wikimedia.org/w/api.php?' + params, {
    headers,
    signal: AbortSignal.timeout(16000),
  })
  const data = await r.json(),
    out = []
  if (data.error) throw Error(data.error.info)
  for (const page of Object.values(data.query?.pages || {})) {
    const f = page.imageinfo?.[0]
    if (!f || !['image/jpeg', 'image/png'].includes(f.mime) || f.size > 30000000) continue
    const meta = f.extmetadata,
      license = meta?.LicenseShortName?.value || ''
    if (!/^(CC BY(-SA)? [\d.]+|CC0( 1.0)?|Public domain)$/i.test(license)) continue
    const credit = {
      url: f.descriptionurl,
      license,
      creator: (meta.Artist?.value || 'Unknown').replace(/<[^>]+>/g, '').slice(0, 250),
    }
    const key = crypto.randomUUID(),
      name = page.title.slice(5)
    records.set(key, { credit, name, url: f.url, mime: f.mime })
    out.push({ key, name, ...credit, width: f.width, height: f.height, preview: f.thumburl })
  }
  return Promise.all(
    out.map(async (a) => {
      try {
        a.preview = 'data:image/jpeg;base64,' + (await image(a.preview)).toString('base64')
      } catch (e) {
        if (process.env.KINO_DEBUG) console.log(e.message)
        a.preview = ''
      }
      return a
    }),
  )
}
async function acquire(key, asset) {
  const item = records.get(key)
  if (!item) throw Error('Search again')
  const dir = path.join(app.getPath('pictures'), 'Kinojs')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, key + (item.mime === 'image/png' ? '.png' : '.jpg'))
  fs.writeFileSync(file, await image(item.url))
  return { ...(await asset(file)), name: item.name, credit: item.credit }
}
module.exports = { commons, acquire }
