const { spawn } = require('node:child_process'),
  { createInterface } = require('node:readline')
module.exports = function codexModels() {
  return new Promise((resolve, reject) => {
    const proc = spawn('codex', ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'] })
    const timeout = setTimeout(() => finish(Error('Model discovery timed out')), 9000)
    let closed = false,
      out = []
    function finish(error) {
      if (closed) return
      closed = true
      clearTimeout(timeout)
      proc.kill()
      error ? reject(error) : resolve(out)
    }
    const send = (method, params, id) =>
      proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params, id }) + '\n')
    proc.stdin.on('error', finish)
    proc.on('error', finish)
    proc.on('close', () => finish(Error('Codex unavailable')))
    createInterface({ input: proc.stdout }).on('line', (line) => {
      let msg
      try {
        msg = JSON.parse(line)
      } catch {
        return
      }
      if (msg.error) return finish(Error(msg.error.message))
      if (msg.id === 1) {
        send('initialized', {})
        send('model/list', { limit: 100, includeHidden: false }, 2)
      }
      if (msg.id === 2) {
        out.push(...(msg.result.data || []).map((m) => m.model || m.id))
        if (msg.result.nextCursor) send('model/list', { cursor: msg.result.nextCursor, limit: 100 }, 2)
        else finish()
      }
    })
    send('initialize', { clientInfo: { name: 'kinojs', version: '0.1.0' } }, 1)
  })
}
