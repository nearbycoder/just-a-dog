// Check the exact bytes served by the site, including the code in the remote
// WebAssembly module. No credentials or special cache headers are used.
import { readdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join, relative, sep } from 'node:path'
import assert from 'node:assert/strict'
import { serve } from './serve.mjs'
import { Workshop, K } from '../site/play/engine.js'
import { five, tail, stand } from '../tests/path.mjs'

const root = new URL('../site/', import.meta.url)
const server = process.env.BASE_URL ? null : await serve()
const base = new URL(process.env.BASE_URL || server.url)
assert.ok(base.pathname.endsWith('/'), 'BASE_URL needs a trailing slash')
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
let count = 0,
  size = 0
async function verify(file) {
  const url = new URL(file.replace(/index\.html$/, ''), base)
  const response = await fetch(url)
  assert.equal(response.status, 200, url.href)
  const remote = Buffer.from(await response.arrayBuffer())
  const expected = await readFile(new URL(file, root))
  assert.equal(hash(remote), hash(expected), 'Unexpected bytes for ' + file)
  count++
  size += remote.length
  const type = response.headers.get('content-type') || ''
  if (file.endsWith('index.html')) {
    assert.match(type, /text\/html/)
    if (file === 'play/index.html') {
      assert.ok(!response.headers.get('x-frame-options'))
      assert.doesNotMatch(
        response.headers.get('content-security-policy') || '',
        /frame-ancestors[^;]+'none'/,
      )
    }
  }
  if (file.endsWith('.wasm')) {
    assert.match(type, /application\/wasm/)
    const module = new WebAssembly.Module(remote)
    assert.deepEqual(WebAssembly.Module.imports(module), [])
    const scene = new Workshop(module)
    for (const night of [0, 1]) {
      scene.reset(night)
      five(scene)
      tail(scene)
      stand(scene)
      const s = scene.state
      assert.equal(s.phase, K.WON)
      assert.equal(s.saved, night + 1)
      assert.equal(s.ears, 6)
      assert.equal(s.pumps, 0)
    }
    console.log('Won both shifts on fetched Blood module', hash(remote))
    scene.dispose()
  }
  if (/\.(vtt|mp4|mp3)$/.test(file)) {
    assert.equal(response.headers.get('access-control-allow-origin'), '*', file + ' CORS')
    if (file.endsWith('.vtt')) {
      assert.match(type, /text\/vtt/)
      assert.equal(remote.toString().match(/-->/g).length, 18)
    } else if (file.endsWith('.mp4')) {
      assert.match(type, /video\/mp4/)
      assert.ok(
        remote.indexOf('moov') > 0 && remote.indexOf('moov') < remote.indexOf('mdat'),
        'MP4 fast start',
      )
      const part = await fetch(url, {
        headers: { Range: 'bytes=524288-524319', Origin: 'https://example.org' },
      })
      assert.equal(part.status, 206, 'Video must be seekable')
      assert.equal(part.headers.get('access-control-allow-origin'), '*', file + ' range CORS')
      assert.equal(part.headers.get('content-range'), 'bytes 524288-524319/' + remote.length)
      assert.deepEqual(Buffer.from(await part.arrayBuffer()), remote.subarray(524288, 524320))
    } else {
      // GitHub Pages serves MP3 as audio/mp3. The local host uses audio/mpeg.
      // tests/site.mjs also plays this through a cross-origin audio element.
      assert.match(type, /^audio\/(?:mpeg|mp3)(?:;|$)/i)
    }
  }
}
try {
  const files = (await readdir(root, { recursive: true, withFileTypes: true }))
    .filter((f) => f.isFile() && !f.name.startsWith('.'))
    .map((f) => relative(fileURLToPath(root), join(f.parentPath, f.name)).split(sep).join('/'))
  for (let i = 0; i < files.length; i += 4) await Promise.all(files.slice(i, i + 4).map(verify))
  assert.ok(count >= 48)
  console.log('Verified', count, 'files,', size, 'bytes at', base.href)
} finally {
  server?.close()
}
