// Local static host for developing the game, with single byte range MP4 support.
import { createServer } from 'node:http'
import { stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve, sep, extname } from 'node:path'
const root = fileURLToPath(new URL('../site/', import.meta.url))
const types = {
  html: 'text/html; charset=UTF-8',
  js: 'text/javascript',
  css: 'text/css',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  jpg: 'image/jpeg',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
  vtt: 'text/vtt',
  wasm: 'application/wasm',
  json: 'application/json',
}
export async function serve(port = 0) {
  const host = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost')
      const file = resolve(
        root,
        '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''),
      )
      if (!file.startsWith(root) || file.slice(root.length - 1).includes(sep + '.')) throw Error()
      const info = await stat(file)
      if (info.isDirectory()) {
        res.writeHead(301, { Location: url.pathname + '/' })
        res.end()
        return
      }
      let start = 0,
        end = info.size - 1,
        status = 200
      const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
      const headers = {
        'Content-Type': types[extname(file).slice(1)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'Accept-Ranges': 'bytes',
      }
      if (r) {
        start = Number(r[1])
        end = r[2] ? Math.min(end, Number(r[2])) : end
        if (start > end) {
          res.writeHead(416)
          res.end()
          return
        }
        status = 206
        headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + info.size
      }
      headers['Content-Length'] = end - start + 1
      res.writeHead(status, headers)
      if (req.method === 'HEAD') res.end()
      else
        createReadStream(file, { start, end })
          .on('error', () => res.destroy())
          .pipe(res)
    } catch {
      res.writeHead(404)
      res.end('No such booth.')
    }
  })
  await new Promise((ok, bad) => host.on('error', bad).listen(port, '127.0.0.1', ok))
  return { url: 'http://127.0.0.1:' + host.address().port + '/', close: () => host.close() }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('Just a Dog is open at ' + (await serve(Number(process.env.PORT || 4189))).url)
}
