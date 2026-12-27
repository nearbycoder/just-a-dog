import { copyFile, mkdir } from 'node:fs/promises'
const dest = new URL('../site/fonts/', import.meta.url)
await mkdir(dest, { recursive: true })
for (const [name, style] of [
  ['nunito', 'wght'],
  ['caveat', 'wght'],
  ['lilita-one', '400'],
]) {
  const pkg = style === 'wght' ? '@fontsource-variable' : '@fontsource'
  const root = new URL('../node_modules/' + pkg + '/' + name + '/', import.meta.url)
  await copyFile(
    new URL('files/' + name + '-latin-' + style + '-normal.woff2', root),
    new URL(name + '.woff2', dest),
  )
  await copyFile(new URL('LICENSE', root), new URL(name + '-LICENSE.txt', dest))
}
