import { createEngine } from '../src/engine.mjs'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const folder = 'public/catalogue/'
const version = createHash('sha256')
for (const name of readdirSync(folder)
  .filter((n) => n.endsWith('.gz'))
  .sort()) {
  version.update(name).update(readFileSync(folder + name))
}
const get = async (k) => JSON.parse(gunzipSync(readFileSync(folder + k + '.gz')))
const e = createEngine(get)
const first = await e('search?limit=20')
const hash = version.digest('hex').slice(0, 16)
const info = { version: hash, chunks: Math.ceil(first.count / 20000) }
writeFileSync('src/catalogue-version.mjs', 'export const catalogue=' + JSON.stringify(info) + '\n')
writeFileSync(folder + 'first.json', JSON.stringify(first))
console.log('Prepared', first.count, 'catalogue entries across', info.chunks, 'chunks.')
