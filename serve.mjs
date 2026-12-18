import {createServer} from 'node:http'
import {readFile, readdir} from 'node:fs/promises'
import {extname} from 'node:path'
import {attachLive} from './live.mjs'

const root = new URL('./dist/', import.meta.url)
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.wasm':'application/wasm','.webp':'image/webp',
  '.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'}
const files = new Set((await readdir(root,{withFileTypes:true})).filter(f => f.isFile()).map(f => f.name))
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  const name = path === '/' ? 'index.html' : path.slice(1)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, {Allow:'GET, HEAD'}).end()
    return
  }
  if (!files.has(name)) {
    res.writeHead(404).end()
    return
  }
  try {
    const bytes = await readFile(new URL(name,root))
    res.writeHead(200, {'Content-Type':types[extname(name)] || 'application/octet-stream',
      'Content-Length':bytes.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
    res.end(req.method === 'HEAD' ? undefined : bytes)
  } catch {
    res.writeHead(500).end('Could not load game file')
  }
})
// Online races share the same address: ws(s)://host/live
attachLive(server)
const port = Number(process.env.PORT || 4173)
server.on('error', err => {
  console.error(err.code === 'EADDRINUSE' ? 'Port busy. Close the other server or set PORT to another number.' : err.message)
  process.exitCode = 1
})
// On Render (RENDER is set) or when HOST is given, listen on all interfaces; locally stay on 127.0.0.1
const host = process.env.HOST || (process.env.RENDER ? '0.0.0.0' : '127.0.0.1')
server.listen(port,host,() => console.log('Play Velora at http://' + (host === '0.0.0.0' ? 'localhost' : host) + ':' + server.address().port + '/'))
