/**
 * Cross-agent kit for DeepSeek Harness.
 *
 * - agent_migrate_session: fork a session into another agent preset without
 *   losing the event prefix (including reasoning and tool events), and pick
 *   the model route for the new session.
 * - shared_memory: a profile-wide key/value memory store shared by every
 *   session and every agent preset in this DSH home.
 */
import { randomUUID } from 'node:crypto'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const name = 'cross-agent-kit'
export const inject = ['tools', 'sessionController', 'sessionQuery', 'agents', 'agentPresets', 'workspaceRegistry']

function memoryDir() {
  return join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'cross-agent-memory')
}

function memoryFile() {
  return join(memoryDir(), 'memory.json')
}

function loadMemory() {
  try {
    const value = JSON.parse(readFileSync(memoryFile(), 'utf8'))
    if (value && typeof value === 'object' && value.entries && typeof value.entries === 'object') return value
  } catch {
    // Missing or unreadable store: start a fresh one on the next write.
  }
  return { version: 1, entries: {} }
}

function saveMemory(value) {
  mkdirSync(memoryDir(), { recursive: true })
  writeFileSync(memoryFile(), JSON.stringify(value, null, 2), 'utf8')
}

function auditLine(kind, detail) {
  try {
    mkdirSync(memoryDir(), { recursive: true })
    appendFileSync(join(memoryDir(), 'audit.jsonl'), JSON.stringify({ at: new Date().toISOString(), kind, ...detail }) + '\n', 'utf8')
  } catch {
    // The audit trail is best-effort and must never fail the tool call.
  }
}

/**
 * Build a ToolDefinition (same runtime shape as dsh-tools' defineTool) without
 * importing the shipped package, so this profile-local bundle has no
 * unresolved peer dependency. Arguments are validated defensively in execute.
 */
function defineSimpleTool(options) {
  const properties = {}
  const required = []
  for (const [key, spec] of Object.entries(options.parameters ?? {})) {
    const { required: isRequired, ...schema } = spec
    properties[key] = schema
    if (isRequired) required.push(key)
  }
  return {
    name: options.name,
    description: options.description,
    host: options.host ?? 'independent',
    parameters: { type: 'object', properties, ...(required.length > 0 ? { required } : {}) },
    output: options.output,
    execute: options.execute,
  }
}

function publicEntry(key, entry) {
  return {
    key,
    content: entry.content,
    tags: entry.tags ?? [],
    updated_at: entry.updated_at,
    updated_by_session: entry.updated_by_session ?? null,
  }
}

export function apply(ctx) {
  ctx.tools.register(defineSimpleTool({
    name: 'shared_memory',
    host: 'independent',
    description: 'Read and write profile-wide shared memory visible to every DSH session and agent. Use action=write to remember a decision/fact for other agents, action=read/list/search to recall, action=delete to remove a key. Keys are stable strings such as "crossyear-wall/architecture".',
    parameters: {
      action: {
        type: 'string',
        required: true,
        description: 'One of: write, read, list, search, delete.',
      },
      key: { type: 'string', description: 'Memory key. Required for write, read and delete.' },
      content: { type: 'string', description: 'Full text to store. Required for write; replaces the existing value for the key.' },
      tags: { type: 'string', description: 'Comma-separated tags, for example "crossyear,miniprogram,architecture".' },
      query: { type: 'string', description: 'Case-insensitive substring to look for in keys, content and tags. Required for search.' },
      limit: { type: 'number', description: 'Maximum number of entries to return for list/search (default 50).' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      const action = String(args.action || '').trim().toLowerCase()
      const store = loadMemory()
      const by = exec.agent?.id ?? null
      if (action === 'write') {
        if (!args.key || !String(args.key).trim()) return JSON.stringify({ ok: false, error: 'key is required' })
        if (args.content === undefined || String(args.content).length === 0) return JSON.stringify({ ok: false, error: 'content is required' })
        const key = String(args.key).trim()
        const entry = {
          content: String(args.content),
          tags: args.tags ? String(args.tags).split(',').map(s => s.trim()).filter(Boolean) : [],
          updated_at: new Date().toISOString(),
          updated_by_session: by,
        }
        store.entries[key] = entry
        store.updated_at = entry.updated_at
        saveMemory(store)
        auditLine('write', { key, by })
        return JSON.stringify({ ok: true, ...publicEntry(key, entry) })
      }
      if (action === 'read') {
        const key = String(args.key || '').trim()
        const entry = store.entries[key]
        if (!entry) return JSON.stringify({ ok: false, error: 'not found', key })
        return JSON.stringify({ ok: true, ...publicEntry(key, entry) })
      }
      if (action === 'delete') {
        const key = String(args.key || '').trim()
        if (!(key in store.entries)) return JSON.stringify({ ok: false, error: 'not found', key })
        delete store.entries[key]
        saveMemory(store)
        auditLine('delete', { key, by })
        return JSON.stringify({ ok: true, deleted: key })
      }
      if (action === 'list' || action === 'search') {
        const limit = Math.max(1, Math.min(200, Math.floor(Number(args.limit) || 50)))
        const query = String(args.query || '').toLowerCase()
        if (action === 'search' && !query) return JSON.stringify({ ok: false, error: 'query is required' })
        const keys = Object.keys(store.entries).sort()
        const items = []
        for (const key of keys) {
          const entry = store.entries[key]
          if (action === 'search') {
            const haystack = [key, entry.content, ...(entry.tags ?? [])].join('\n').toLowerCase()
            if (!haystack.includes(query)) continue
          }
          items.push(publicEntry(key, entry))
          if (items.length >= limit) break
        }
        return JSON.stringify({ ok: true, count: items.length, total_keys: keys.length, items })
      }
      return JSON.stringify({ ok: false, error: 'unknown action; use write, read, list, search or delete' })
    },
  }))

  ctx.tools.register(defineSimpleTool({
    name: 'agent_migrate_session',
    host: 'independent',
    description: 'Losslessly fork a completed DSH session into another agent preset (default: trans). The fork inherits the full event prefix, including reasoning, tool calls and tool results; it is a new session and the source is left untouched. The model route defaults to the current default (deepseek-account / deepseek-flash); pass provider/model explicitly to switch, for example trans86 / gpt-6.3-astra once that account has balance.',
    parameters: {
      session_id: { type: 'string', required: true, description: 'Source session id, for example session-fba48c00-...' },
      agent_preset: { type: 'string', description: 'Target agent preset id. Defaults to "trans".' },
      provider: { type: 'string', description: 'Model provider id for the new session. Defaults to "deepseek-account".' },
      model: { type: 'string', description: 'Model id for the new session. Defaults to "deepseek-flash".' },
      reasoning_effort: { type: 'string', description: 'Optional reasoning effort for the new session.' },
      at_seq: { type: 'number', description: 'Inclusive last source event seq to copy. Defaults to the last event of the source session.' },
      title: { type: 'string', description: 'Optional title for the new session.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      const sourceId = String(args.session_id || '').trim()
      if (!sourceId) return JSON.stringify({ ok: false, error: 'session_id is required' })
      const presetId = args.agent_preset ? String(args.agent_preset) : 'trans'
      const provider = args.provider ? String(args.provider) : 'deepseek-account'
      const model = args.model ? String(args.model) : 'deepseek-flash'
      const sourceAgent = ctx.agents.get(sourceId)
      if (sourceAgent) {
        const boundary = ctx.agents.turnBoundaryOf(sourceAgent.session)
        if (boundary.openTurnStartSeq !== null) {
          return JSON.stringify({ ok: false, error: 'source session is running a turn; retry when idle' })
        }
      }
      let observation
      try {
        observation = await ctx.sessionQuery.observeSession(sourceId)
      } catch (error) {
        return JSON.stringify({ ok: false, error: 'cannot observe source session: ' + String(error) })
      }
      try {
        const events = observation.events
        if (events.length === 0) return JSON.stringify({ ok: false, error: 'source session has no events' })
        const atSeq = args.at_seq === undefined ? events[events.length - 1].seq : Number(args.at_seq)
        if (!events.some(event => event.seq === atSeq)) {
          return JSON.stringify({ ok: false, error: 'at_seq does not exist in the source event log', at_seq: atSeq })
        }
        const presets = ctx.get('agentPresets')
        if (!presets) return JSON.stringify({ ok: false, error: 'agent preset service is not available' })
        let resolvedPreset
        try {
          resolvedPreset = await presets.resolve(presetId)
        } catch (error) {
          return JSON.stringify({ ok: false, error: `cannot resolve agent preset "${presetId}": ` + String(error) })
        }
        const childId = 'session-' + randomUUID()
        let child
        try {
          child = await observation.data.fork(childId, { at: atSeq, meta: { agentPreset: resolvedPreset.id } })
          await child.close()
        } catch (error) {
          return JSON.stringify({ ok: false, error: 'fork failed: ' + String(error) })
        }
        // Resume through the session controller so it composes the recorded
        // preset exactly as a normal session would (model selection, preset mount).
        let found
        try {
          found = await ctx.sessionController.resolveAgent(childId)
        } catch (error) {
          return JSON.stringify({ ok: false, error: 'agent resume failed after fork: ' + String(error), session_id: childId })
        }
        if ('error' in found) {
          return JSON.stringify({ ok: false, error: 'agent resolution returned an error after fork: ' + String(found.error?.message ?? found.error), session_id: childId })
        }
        let modelWarning = null
        try {
          const selection = { sessionId: childId, provider, model }
          if (args.reasoning_effort) selection.reasoningEffort = String(args.reasoning_effort)
          await ctx.sessionController.selectModel(selection)
        } catch (error) {
          modelWarning = 'session created, but selecting the requested model failed: ' + String(error)
        }
        let attached = false
        try {
          for (const workspace of ctx.workspaceRegistry.list()) {
            if (workspace.sessionIds.includes(sourceId)) {
              await workspace.attachSession(childId)
              attached = true
              break
            }
          }
        } catch (error) {
          return JSON.stringify({ ok: true, session_id: childId, warning: 'fork created but workspace attach failed: ' + String(error) })
        }
        let title = null
        let titleError = null
        if (args.title) {
          try {
            const renamed = await ctx.sessionController.rename({ sessionId: childId, title: String(args.title) })
            title = renamed?.title ?? String(args.title)
          } catch (error) {
            titleError = String(error)
          }
        }
        auditLine('migrate', { sourceId, childId, presetId, provider, model, atSeq, by: exec.agent?.id ?? null })
        return JSON.stringify({
          ok: true,
          source_session_id: sourceId,
          session_id: childId,
          agent_preset: resolvedPreset.id,
          provider,
          model,
          reasoning_effort: args.reasoning_effort ?? null,
          model_warning: modelWarning,
          copied_through_seq: atSeq,
          source_event_count: events.length,
          copied_event_count: events.filter(event => event.seq <= atSeq).length,
          workspace_attached: attached,
          title,
          title_error: titleError,
        })
      } finally {
        try { observation[Symbol.dispose]?.() } catch { /* already disposed */ }
      }
    },
  }))

  ctx.tools.register(defineSimpleTool({
    name: 'agent_set_model',
    host: 'independent',
    description: 'Set the model route of an existing DSH session through the session controller. Appends a model/selection event; earlier history stays intact. Also updates the profile default model selection.',
    parameters: {
      session_id: { type: 'string', required: true, description: 'Target session id.' },
      provider: { type: 'string', required: true, description: 'Provider id, for example trans86.' },
      model: { type: 'string', required: true, description: 'Model id, for example gpt-6.3-astra.' },
      reasoning_effort: { type: 'string', description: 'Optional reasoning effort.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      if (!args.session_id || !args.provider || !args.model) {
        return JSON.stringify({ ok: false, error: 'session_id, provider and model are required' })
      }
      try {
        const selection = { sessionId: String(args.session_id), provider: String(args.provider), model: String(args.model) }
        if (args.reasoning_effort) selection.reasoningEffort = String(args.reasoning_effort)
        const result = await ctx.sessionController.selectModel(selection)
        return JSON.stringify({ ok: true, session_id: selection.sessionId, selected: result.selected })
      } catch (error) {
        return JSON.stringify({ ok: false, error: String(error) })
      }
    },
  }))
}
