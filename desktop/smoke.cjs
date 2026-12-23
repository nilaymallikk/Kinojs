module.exports = async (win, actions, app) => {
  const fs = require('node:fs')
  let js = (s) => win.webContents.executeJavaScript(s),
    wait = (ms) => new Promise((r) => setTimeout(r, ms))
  win.webContents.on('console-message', (e) => console.log(e.message))
  try {
    await wait(1100)
    fs.writeFileSync('/tmp/kino.png', (await win.webContents.capturePage()).toPNG())
    console.log(await js('document.body.innerText.slice(0,600)'))
    if (process.env.KINO_TEST === 'vertical') {
      const { dialog } = require('electron')
      dialog.showSaveDialog = async () => ({ filePath: '/tmp/kino-vertical.mp4' })
      const server = require('node:http')
        .createServer((req, res) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify(
              req.url.endsWith('/models')
                ? { data: [{ id: 'test-editor' }] }
                : {
                    choices: [
                      {
                        message: {
                          content:
                            '{"edits":[{"name":"Vertical test","start":0,"duration":3,"why":"Hook"}]}',
                        },
                      },
                    ],
                  },
            ),
          )
        })
        .listen(18591, '127.0.0.1')
      const info = { provider: 'API', url: 'http://127.0.0.1:18591/v1', model: 'test-editor' }
      console.log('API', await actions.models('API', info.url), await actions.ask(info, 'test'))
      server.close()
      const example = await js('JSON.parse(localStorage.kino)')
      example.ratio = '9:16'
      example.clips = example.clips
        .filter((c) => c.start === 0)
        .map((c) => ({ ...c, duration: 3, x: 50 }))
      example.assets = example.assets.filter((a) => example.clips.some((c) => c.asset === a.id))
      const f = '/tmp/kino-input.json'
      fs.writeFileSync(f, JSON.stringify(example))
      dialog.showOpenDialog = async () => ({ filePaths: [f] })
      await js(
        `window.btn=s=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===s).click();document.querySelector('.project').click()`,
      )
      await wait(200)
      await js("btn('Open project')")
      await wait(400)
      await js("btn('Export')")
      await wait(180)
      await js(
        `let el=document.querySelector('.dialog select');el.value='720';el.dispatchEvent(new Event('change',{bubbles:true}))`,
      )
      await wait(150)
      await js("btn('Export video')")
      for (let i = 0; i < 40; i++) {
        await wait(1000)
        let status = await js("document.querySelector('.toast')?.innerText")
        if (!status?.includes('Rendering')) {
          console.log(status)
          break
        }
      }
    }
    if (process.env.KINO_TEST === 'media') {
      const { dialog } = require('electron')
      dialog.showOpenDialog = async () => ({ filePaths: ['/tmp/kino-vertical.mp4'] })
      const result = await actions.pick(false),
        a = result.assets[0]
      const src = 'kino://media/' + encodeURIComponent(a.src)
      console.log(
        'video',
        await js(
          `(async()=>{let v=document.createElement('video');v.crossOrigin='anonymous';v.src='${src}';await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=j});v.currentTime=1.7;await new Promise(r=>v.onseeked=r);let cv=document.createElement('canvas');cv.getContext('2d').drawImage(v,0,0);return [v.duration,v.videoWidth,v.currentTime,cv.toDataURL().length]})()`,
        ),
      )
      console.log(
        'models',
        await Promise.all(
          ['Pi', 'Codex', 'Antigravity'].map(async (name) => [
            name,
            (await actions.models(name)).length,
          ]),
        ),
      )
      const config = actions.bridge()
      const { Client } = require('@modelcontextprotocol/sdk/client/index.js'),
        { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js')
      const client = new Client({ name: 'kino-tests', version: '0.1.0' })
      await client.connect(new StdioClientTransport(config))
      console.log(
        'MCP',
        await client.callTool({
          name: 'propose_edit',
          arguments: {
            name: 'Test inbound',
            action: 'title',
            why: 'Testing integration',
            start: 3,
            duration: 4,
          },
        }),
      )
      await wait(300)
      console.log(await js("document.body.innerText.includes('Test inbound')"))
      await client.close()
    }
    if (process.env.KINO_TEST === 'long') {
      const { dialog } = require('electron')
      dialog.showOpenDialog = async () => ({ filePaths: ['/tmp/kino-folder'] })
      dialog.showSaveDialog = async () => ({ filePath: '/tmp/kino-long.mp4' })
      await js(
        `window.btn=s=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===s).click();document.querySelector('[title="Import a project folder"]').click()`,
      )
      await wait(3000)
      console.log(await js('document.body.innerText.slice(-700)'))
      await js("btn('Assemble locally')")
      await wait(14000)
      console.log(await js('document.body.innerText.slice(0,600)'))
      await js(
        `const cv=document.querySelector(".scroll canvas");cv.setPointerCapture=()=>{};const rect=cv.getBoundingClientRect();cv.dispatchEvent(new PointerEvent("pointerdown",{clientX:rect.left+2,clientY:rect.top+45,pointerId:1,bubbles:true}))`,
      )
      await wait(200)
      await js(
        `let titleField=document.querySelector('.agent textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(titleField,'Athens');titleField.dispatchEvent(new Event('input',{bubbles:true}));btn('Export')`,
      )
      await wait(250)
      await js(
        `let el=document.querySelector('.dialog select');el.value='720';el.dispatchEvent(new Event('change',{bubbles:true}))`,
      )
      await wait(150)
      await js("btn('Export video')")
      for (let i = 0; i < 500; i++) {
        await wait(1000)
        let status = await js("document.querySelector('.toast')?.innerText")
        if (i % 10 === 0) console.log(status)
        if (!status?.includes('Rendering')) {
          console.log(status)
          break
        }
      }
    }
    if (process.env.KINO_TEST === 'render') {
      let { dialog } = require('electron')
      dialog.showSaveDialog = async () => ({ filePath: '/tmp/kino-test.mp4' })
      await js(
        `window.btn=s=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===s).click();btn('Export')`,
      )
      await wait(200)
      await js(
        `let el=document.querySelector('.dialog select');el.value='720';el.dispatchEvent(new Event('change',{bubbles:true}))`,
      )
      await wait(150)
      await js("btn('Export video')")
      for (let i = 0; i < 260; i++) {
        await wait(1000)
        let status = await js("document.querySelector('.toast')?.innerText")
        if (i % 10 === 0) console.log(status)
        if (!status?.includes('Rendering')) {
          console.log(status)
          break
        }
      }
    }
  } catch (e) {
    console.error(e)
  } finally {
    app.quit()
  }
}
