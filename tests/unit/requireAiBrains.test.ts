import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = path.resolve('scripts', 'require-ai-brains.mjs')

let base: string
let project: string

const run = (input: unknown) =>
  spawnSync('node', [script], { input: JSON.stringify(input), encoding: 'utf8' })
const edit = (file: string) => run({ tool_name: 'Edit', tool_input: { file_path: file }, cwd: base })
const bash = (command: string, cwd = base) => run({ tool_name: 'Bash', tool_input: { command }, cwd })
const addBrains = (dir: string) => {
  mkdirSync(path.join(dir, 'common'), { recursive: true })
  writeFileSync(path.join(dir, 'common', 'rules.md'), '# rules')
}

beforeEach(() => {
  base = mkdtempSync(path.join(os.tmpdir(), 'require-ai-brains-'))
  project = path.join(base, 'noe-shiftica')
  mkdirSync(path.join(project, '.git'), { recursive: true })
  mkdirSync(path.join(project, 'src'), { recursive: true })
  writeFileSync(path.join(project, 'CLAUDE.md'), '> ../ai-brains が無ければ作業を始めない')
})
afterEach(() => rmSync(base, { recursive: true, force: true }))

describe('require-ai-brains hook', () => {
  it('blocks edits in a project that needs ai-brains when it is missing', () => {
    const res = edit(path.join(project, 'src', 'a.ts'))
    expect(res.status).toBe(2)
    expect(res.stderr).toContain('ai-brains')
  })

  it('blocks new files too (path does not exist yet)', () => {
    expect(edit(path.join(project, 'src', 'new', 'b.ts')).status).toBe(2)
  })

  it('allows edits once ai-brains sits next to the project', () => {
    addBrains(path.join(base, 'ai-brains'))
    expect(edit(path.join(project, 'src', 'a.ts')).status).toBe(0)
  })

  it('allows the in-repo fallback location used on the local PC', () => {
    addBrains(path.join(project, 'ai-brains'))
    expect(edit(path.join(project, 'src', 'a.ts')).status).toBe(0)
  })

  it('ignores projects that do not use ai-brains', () => {
    const other = path.join(base, 'template')
    mkdirSync(path.join(other, '.git'), { recursive: true })
    writeFileSync(path.join(other, 'CLAUDE.md'), '# plain project')
    expect(edit(path.join(other, 'README.md')).status).toBe(0)
  })

  it('blocks git commit / push aimed at the project via -C or cd', () => {
    expect(bash(`git -C ${project} commit -m x`).status).toBe(2)
    expect(bash(`cd ${project} && git push -u origin main`).status).toBe(2)
    expect(bash('git commit -m x', project).status).toBe(2)
  })

  it('lets read-only git and other commands through', () => {
    expect(bash(`git -C ${project} status`).status).toBe(0)
    expect(bash(`cd ${project} && ls`).status).toBe(0)
  })

  it('does not block on unreadable input', () => {
    expect(spawnSync('node', [script], { input: 'not json', encoding: 'utf8' }).status).toBe(0)
  })
})
