// Restore the standalone storyboard without storing the PNGs twice.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const name = 'gpt-liquid-frames.html'
const read = path => readFileSync(new URL(path, import.meta.url))
const html = read(name).toString('utf8').replace(/frames\/gpt-\d{2}\.png/g,
  path => 'data:image/png;base64,' + read(path).toString('base64'))
const expected = 'd5ce12a1f4329fb87299df47b130a3eae6386b1155fe21faa49fe618259a5433'
if (createHash('sha256').update(html).digest('hex') !== expected) throw Error('Unexpected viewer or frame contents')
const out = join(mkdtempSync(join(tmpdir(), 'journal-')), name)
writeFileSync(out, html, { flag: 'wx' })
console.log(out)
