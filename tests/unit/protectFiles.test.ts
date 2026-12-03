import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, appendFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = path.resolve('scripts', 'protect-files.sh')
let repo: string
const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, stdio: 'pipe' })
const hook = () => spawnSync('bash', [script], { cwd: repo, encoding: 'utf8' }).status

beforeEach(() => {
  repo = mkdtempSync(path.join(os.tmpdir(), 'protect-files-'))
  git('init', '-q')
  mkdirSync(path.join(repo, 'src', 'collections'), { recursive: true })
  mkdirSync(path.join(repo, 'src', 'lib'), { recursive: true })
  writeFileSync(path.join(repo, 'src', 'collections', 'Posts.ts'), 'a')
  writeFileSync(path.join(repo, 'src', 'lib', 'other.ts'), 'b')
  git('add', '-A')
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'init')
})
afterEach(() => rmSync(repo, { recursive: true, force: true }))

describe('protect-files pre-commit hook', () => {
  it('blocks deleting a protected file', () => {
    git('rm', '-q', 'src/collections/Posts.ts')
    expect(hook()).toBe(1)
  })

  it('blocks moving a protected file out of its folder', () => {
    git('mv', 'src/collections/Posts.ts', 'src/lib/Posts.ts')
    expect(hook()).toBe(1)
  })

  it('blocks editing a protected file', () => {
    appendFileSync(path.join(repo, 'src', 'collections', 'Posts.ts'), 'x')
    git('add', '-A')
    expect(hook()).toBe(1)
  })

  it('lets other files through', () => {
    appendFileSync(path.join(repo, 'src', 'lib', 'other.ts'), 'x')
    git('add', '-A')
    expect(hook()).toBe(0)
  })
})
