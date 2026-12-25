import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, name, inject } from '../index.js'

function makeHarness() {
  const tools = new Map()
  const ctx = {
    tools: { register: def => { tools.set(def.name, def); return () => {} } },
    agents: { get: () => undefined, turnBoundaryOf: () => ({ openTurnStartSeq: null }) },
    sessionQuery: { observeSession: async () => { throw new Error('not used in this test') } },
    sessionController: {
      selectModel: async selection => ({ selected: { provider: selection.provider, model: selection.model } }),
      resolveAgent: async () => { throw new Error('not used in this test') },
      rename: async ({ title }) => ({ title }),
    },
    workspaceRegistry: { list: () => [] },
    get: key => key === 'agentPresets' ? { resolve: async id => ({ id }) } : undefined,
  }
  apply(ctx)
  return tools
}

test('plugin exports its identity and registers all three tools', () => {
  assert.equal(name, 'cross-agent-kit')
  assert.deepEqual(inject, ['tools', 'sessionController', 'sessionQuery', 'agents', 'agentPresets', 'workspaceRegistry'])
  const tools = makeHarness()
  assert.deepEqual([...tools.keys()].sort(), ['agent_migrate_session', 'agent_set_model', 'shared_memory'])
})

test('shared_memory supports write, read, search, list and delete in DSH_HOME', async () => {
  const home = mkdtempSync(join(tmpdir(), 'dsh-cross-agent-test-'))
  const prev = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    const memory = makeHarness().get('shared_memory')
    const bad = JSON.parse(await memory.execute({ action: 'read', key: 'missing' }, {}))
    assert.equal(bad.ok, false)
    const written = JSON.parse(await memory.execute({ action: 'write', key: 'kit/demo', content: 'hello memory', tags: 'demo, test' }, { agent: { id: 'agent-a' } }))
    assert.equal(written.ok, true)
    assert.deepEqual(written.tags, ['demo', 'test'])
    const read = JSON.parse(await memory.execute({ action: 'read', key: 'kit/demo' }, {}))
    assert.equal(read.content, 'hello memory')
    const search = JSON.parse(await memory.execute({ action: 'search', query: 'memory' }, {}))
    assert.equal(search.count, 1)
    const list = JSON.parse(await memory.execute({ action: 'list', limit: 10 }, {}))
    assert.equal(list.total_keys, 1)
    const deleted = JSON.parse(await memory.execute({ action: 'delete', key: 'kit/demo' }, {}))
    assert.equal(deleted.ok, true)
    const after = JSON.parse(await memory.execute({ action: 'list' }, {}))
    assert.equal(after.total_keys, 0)
  } finally {
    if (prev === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prev
    rmSync(home, { recursive: true, force: true })
  }
})

test('agent_migrate_session validates required arguments', async () => {
  const migrate = makeHarness().get('agent_migrate_session')
  const res = JSON.parse(await migrate.execute({}, {}))
  assert.equal(res.ok, false)
  assert.match(res.error, /session_id is required/)
})

test('agent_set_model forwards selection and rejects missing arguments', async () => {
  const setModel = makeHarness().get('agent_set_model')
  const missing = JSON.parse(await setModel.execute({ session_id: 's' }, {}))
  assert.equal(missing.ok, false)
  const ok = JSON.parse(await setModel.execute({ session_id: 's', provider: 'p', model: 'm', reasoning_effort: 'high' }, {}))
  assert.equal(ok.ok, true)
  assert.deepEqual(ok.selected, { provider: 'p', model: 'm' })
})