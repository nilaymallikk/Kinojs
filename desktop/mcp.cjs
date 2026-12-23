const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js'),
  { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js'),
  { z } = require('zod')
const server = new McpServer({ name: 'kinojs', version: '0.1.0' })
server.registerTool(
  'propose_edit',
  {
    description:
      'Propose a single title or change to the selected clip in Kinojs. User reviews before applying. Times in seconds.',
    inputSchema: {
      action: z.enum(['title', 'update']),
      name: z.string().optional(),
      start: z.number().nonnegative().optional(),
      duration: z.number().positive().optional(),
      scale: z.number().optional(),
      volume: z.number().optional(),
      why: z.string(),
    },
  },
  (args) =>
    new Promise((res, rej) => {
      const c = require('node:net').connect(process.env.KINO_SOCKET, () =>
        c.write(JSON.stringify(args) + '\n'),
      )
      c.on('error', rej)
      c.on('data', (d) => res({ content: [{ type: 'text', text: String(d) }] }))
    }),
)
server.connect(new StdioServerTransport())
