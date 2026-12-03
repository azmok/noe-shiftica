#!/usr/bin/env node
// Claude Code の PreToolUse hook。分類 startup-declaration-skipped のミス（2回目・2026-12-01）を受けて追加（あずま承認 2026-12-01）。
// ai-brains（AI 共通の脳）を読めないまま、ai-brains を前提にしたプロジェクトを編集・commit・push するのを止める。
//
// - 対象：ファイルを書き換えるツール（Edit / Write / MultiEdit / NotebookEdit）と、Bash の git commit / git push。
// - 「ai-brains を前提にしたプロジェクト」＝ Git リポジトリの一番上の CLAUDE.md か AGENTS.md に「ai-brains」と書いてあるもの。
// - ai-brains の置き場所：リポジトリの隣（../ai-brains）か、リポジトリの中（ai-brains/）。どちらかに common/rules.md があれば通す。
// - 依存なし・1ファイルで動く。クラウド環境の起動スクリプトも、同じ中身を ~/.claude/hooks/ に置いて使う。
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

function findRepoRoot(start) {
  let dir = start
  try {
    if (!statSync(dir).isDirectory()) dir = path.dirname(dir)
  } catch {
    dir = path.dirname(dir) // 新しく作るファイルはまだ無い
  }
  for (;;) {
    if (existsSync(path.join(dir, '.git'))) return dir
    const parent = path.dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

function needsBrains(root) {
  for (const name of ['CLAUDE.md', 'AGENTS.md']) {
    try {
      if (readFileSync(path.join(root, name), 'utf8').includes('ai-brains')) return true
    } catch {
      // 無ければ次へ
    }
  }
  return false
}

function hasBrains(root) {
  return [path.join(root, '..', 'ai-brains'), path.join(root, 'ai-brains')].some((dir) =>
    existsSync(path.join(dir, 'common', 'rules.md')),
  )
}

/** Bash の git commit / git push が触るリポジトリの候補（cwd・-C・cd の行き先） */
function bashTargets(command, cwd) {
  if (!/\bgit\b[^\n;&|]*\s(?:commit|push)\b/.test(command)) return []
  const dirs = [cwd]
  for (const m of command.matchAll(/\bgit\s+-C\s+("[^"]+"|'[^']+'|\S+)/g)) dirs.push(m[1])
  for (const m of command.matchAll(/(?:^|[;&|]\s*|\s)cd\s+("[^"]+"|'[^']+'|[^\s;&|]+)/g)) dirs.push(m[1])
  return dirs.map((d) => path.resolve(cwd, d.replace(/^["']|["']$/g, '')))
}

export function check(input) {
  const tool = input?.tool_name
  const params = input?.tool_input ?? {}
  const cwd = typeof input?.cwd === 'string' ? input.cwd : process.cwd()
  let targets = []
  if (EDIT_TOOLS.has(tool)) {
    const file = params.file_path ?? params.notebook_path
    if (typeof file === 'string' && file) targets = [path.resolve(cwd, file)]
  } else if (tool === 'Bash' && typeof params.command === 'string') {
    targets = bashTargets(params.command, cwd)
  }
  for (const target of targets) {
    const root = findRepoRoot(target)
    if (root && needsBrains(root) && !hasBrains(root)) {
      return (
        `require-ai-brains: ${path.basename(root)} は ai-brains（AI 共通の脳）を前提にしたプロジェクトなのに、` +
        `${path.join(path.dirname(root), 'ai-brains')} がありません。編集・commit・push の前に止まって、` +
        'あずまにセッションへ azmok/ai-brains を追加してもらう（読めたら始める前の宣言をしてから続ける）。'
      )
    }
  }
  return null
}

// Windows のパス（C:\\…）でも本体として動くよう、URL にそろえて比べる
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let input
  try {
    input = JSON.parse(readFileSync(0, 'utf8'))
  } catch {
    process.exit(0) // 入力を読めないときは作業を止めない
  }
  const message = check(input)
  if (message) {
    console.error(message)
    process.exit(2)
  }
}
