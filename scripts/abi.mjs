// Keep a single ABI definition. Fail closed if a non-i32 field enters the state.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const code = readFileSync(root + 'game/dog.blood', 'utf8')
const fields = code
  .match(/pub struct State \{([^}]*)\}/)[1]
  .trim()
  .split('\n')
let offset = 0
let access = ''
const constants = [...code.matchAll(/^pub const (\w+): i32 = (\d+)$/gm)].map(
  ([, name, value]) => '  ' + name + ': ' + value + ',',
)
for (const field of fields) {
  const match = field.trim().match(/^(\w+): (i32|\[i32; (\d+)\])$/)
  if (!match) throw Error('Unsupported state member ' + field)
  const n = Number(match[3] ?? 1)
  access +=
    '    ' +
    match[1] +
    ': ' +
    (n === 1 ? 'v[' + offset + ']' : 'v.subarray(' + offset + ', ' + (offset + n) + ')') +
    ',\n'
  offset += n
}
const out =
  '// Generated from game/dog.blood by scripts/abi.mjs\n' +
  'export const K = Object.freeze({\n' +
  constants.join('\n') +
  '\n})\n' +
  'export const WORDS = ' +
  offset +
  '\n' +
  'export function decode(v) {\n  return {\n' +
  access +
  '  }\n}\n'
const wasm = readFileSync(root + 'site/play/kennel.wasm')
const m = new WebAssembly.Module(wasm)
if (WebAssembly.Module.imports(m).length) throw Error('Expected a standalone Blood build')
const e = new WebAssembly.Instance(m).exports
e.__wasm_call_ctors?.()
if (e.kennel_size() !== offset * 4) throw Error('Blood record layout changed')
writeFileSync(root + 'site/play/abi.js', out)
console.log('Blood 0.0.24 · ' + wasm.length + ' bytes · ' + offset + ' state words')
