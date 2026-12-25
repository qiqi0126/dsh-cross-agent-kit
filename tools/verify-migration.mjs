#!/usr/bin/env node
/**
 * Verify that a migrated (forked) DSH session kept the source event prefix losslessly.
 *
 * Usage:
 *   node tools/verify-migration.mjs --source <session-id> --child <session-id> [options]
 *
 * Options:
 *   --home <dir>           DSH home (default: %DSH_HOME% or ~/.dsh)
 *   --sessions-dir <dir>   Sessions root (default: <home>/sessions). When omitted, the
 *                          workspace directory containing both session ids is located
 *                          automatically under <home>/sessions.
 *   --workspace <dir>      Workspace path (optional; helps when auto-discovery is ambiguous)
 *
 * Exit code 0 when every compared event matches and the child contains the full source
 * prefix; 1 on mismatch or missing input; 2 on usage error.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zstdDecompressSync } from 'node:zlib'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'

function arg(flag) {
  const i = process.argv.indexOf(flag)
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : undefined
}

const sourceId = arg('--source')
const childId = arg('--child')
if (!sourceId || !childId) {
  console.error('Usage: node tools/verify-migration.mjs --source <session-id> --child <session-id> [--home <dir>] [--sessions-dir <dir>] [--workspace <dir>]')
  process.exit(2)
}

const home = resolve(arg('--home') || process.env.DSH_HOME || join(homedir(), '.dsh'))
const sessionsRoot = resolve(arg('--sessions-dir') || join(home, 'sessions'))

function hasSessionDir(root, id) {
  try {
    return statSync(join(root, id)).isDirectory()
  } catch {
    return false
  }
}

function findWorkspaceDir() {
  const explicit = arg('--workspace')
  if (explicit) return resolve(arg('--sessions-dir') || join(home, 'sessions'))
  // The workspace bucket under sessions/ contains both session directories.
  if (hasSessionDir(sessionsRoot, sourceId) && hasSessionDir(sessionsRoot, childId)) return sessionsRoot
  if (!existsSync(sessionsRoot)) return null
  for (const name of readdirSync(sessionsRoot)) {
    const candidate = join(sessionsRoot, name)
    if (hasSessionDir(candidate, sourceId) && hasSessionDir(candidate, childId)) return candidate
  }
  return null
}

const base = findWorkspaceDir()
if (!base) {
  console.error(`Cannot locate a sessions directory containing both ${sourceId} and ${childId} under ${sessionsRoot}.`)
  console.error('Pass --sessions-dir <workspace-bucket> or --home <DSH_HOME> explicitly.')
  process.exit(1)
}

function load(id) {
  const dir = join(base, id)
  const file = readdirSync(dir).filter(name => name.endsWith('.zstd')).sort().pop()
  if (!file) throw new Error(`No .zstd session log found in ${dir}`)
  const text = zstdDecompressSync(readFileSync(join(dir, file))).toString('utf8')
  const lines = text.split('\n').filter(line => line.trim().length > 0)
  return { file, lines, records: lines.map(line => JSON.parse(line)) }
}

const source = load(sourceId)
const child = load(childId)
console.log('sessions directory:', base)
console.log('source file:', source.file, 'records:', source.records.length)
console.log('child  file:', child.file, 'records:', child.records.length)

// Header records are session/header (or legacy records without seq but with id); all
// remaining records are ordered events with a numeric seq.
function split(records) {
  const headers = []
  const events = []
  for (const r of records) {
    if (r && typeof r === 'object' && (r.type === 'session/header' || r.type === 'header' || (r.seq === undefined && r.id !== undefined))) headers.push(r)
    else events.push(r)
  }
  return { headers, events }
}
const s = split(source.records)
const c = split(child.records)
console.log('source headers:', s.headers.length, 'events:', s.events.length)
console.log('child  headers:', c.headers.length, 'events:', c.events.length)

const canonical = value => JSON.stringify(value)
let mismatches = 0
const n = Math.min(s.events.length, c.events.length)
for (let i = 0; i < n; i++) {
  if (canonical(s.events[i]) !== canonical(c.events[i])) {
    if (mismatches < 5) {
      console.log('MISMATCH event index', i)
      console.log('  source:', canonical(s.events[i]).slice(0, 240))
      console.log('  child :', canonical(c.events[i]).slice(0, 240))
    }
    mismatches++
  }
}

const hash = records => createHash('sha256').update(records.map(canonical).join('\n')).digest('hex')
console.log('compared events:', n, 'mismatches:', mismatches)
console.log('source events sha256:', hash(s.events))
console.log('child  events sha256:', hash(c.events.slice(0, n)))
console.log('child owns extra events:', c.events.length - n)
if (c.events.length > n) console.log('first extra event:', canonical(c.events[n]).slice(0, 400))

if (mismatches > 0 || c.events.length < s.events.length) {
  console.error('FAIL: migrated session does not contain the source event prefix losslessly.')
  process.exit(1)
}
console.log('PASS: migrated session matches the source event prefix losslessly.')
process.exit(0)