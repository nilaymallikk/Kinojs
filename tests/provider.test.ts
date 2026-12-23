import { it, expect } from 'vitest'
import http from 'node:http'
import { createRequire } from 'node:module'
const ai = createRequire(import.meta.url)('../desktop/ai.cjs')
it('streams discrete NDJSON commands across arbitrary event boundaries', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    for (const content of ['{"name":"ক', 'থা"}\n{"name":', '"Two"}\n'])
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\n')
    res.end('data: [DONE]\n\n')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const results: any[] = []
  try {
    const { port } = server.address() as any
    await ai.stream(
      { provider: 'API', model: 'test', url: 'http://127.0.0.1:' + port },
      'test',
      (x: any) => results.push(x),
    )
    expect(results).toEqual([{ name: 'কথা' }, { name: 'Two' }])
  } finally {
    server.close()
  }
})
