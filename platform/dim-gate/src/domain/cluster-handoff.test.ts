import { describe, it, expect } from 'vitest'
import { createSeed } from '../demo/seed'
import { readStoredSnapshot } from '../demo/migrations'
import { createEngine } from './engine'
import { clusterHandoffViewSchema, demoHandoffClusterId as ciId } from './cluster-handoff'

const base = `/cluster-handoffs/${ciId}`
const plan = { targetVersion: '2-demo', windowStart: '2026-09-22T01:00:00Z', windowEnd: '2026-09-22T02:00:00Z' }

function harness(snapshot = createSeed('cluster-demo')) {
  const engine = createEngine(snapshot, () => {})
  let sequence = 0
  const read = (actor = 'user-ops') => clusterHandoffViewSchema.parse(engine.read(base, new URLSearchParams(), actor))
  const send = (action: string, body: object, key = `cmd-${++sequence}`, actorId = 'user-ops') => engine.command({
    sessionId: snapshot.sessionId, actorId, path: base + '/' + action, method: 'POST', key, body,
  })
  const inventory = () => engine.getSnapshot().entities.cis.find(ci => ci.id === ciId)!
  return { engine, read, send, inventory }
}

describe('managed cluster upgrade handoff', () => {
  it('tracks external completion separately from shared inventory observations across reload', async () => {
    const h = harness(), initial = h.inventory()
    expect(h.read()).toMatchObject({ state: 'idle', observedVersion: '1-demo', version: 1, externalId: initial.externalId })
    const cmd = { expectedVersion: 1, ...plan }
    const original = await h.send('handoff', cmd, 'handoff-a')
    await h.send('report', { expectedVersion: 2 })
    expect(h.inventory()).toEqual(initial)
    const resumed = harness(readStoredSnapshot(h.engine.getSnapshot()))
    expect(resumed.read('user-rd-commerce')).toMatchObject({ state: 'reported', ...plan, observedAt: initial.observedAt, observedVersion: '1-demo', canManage: false })
    expect(await resumed.send('handoff', cmd, 'handoff-a')).toEqual(original)
    await resumed.send('observe', { expectedVersion: 3, observedVersion: '1-demo' })
    expect(resumed.read()).toMatchObject({ state: 'reported', observedVersion: '1-demo' })
    expect(resumed.inventory().observedAt).not.toEqual(initial.observedAt)
    await resumed.send('observe', { expectedVersion: 4, observedVersion: '2-demo' })
    expect(resumed.read()).toMatchObject({ state: 'verified', version: 5, observedVersion: '2-demo' })
    const corrupt = resumed.engine.getSnapshot()
    corrupt.entities.cis.find(ci => ci.id === ciId)!.attributes.versionLabel = '1-demo'
    expect(() => readStoredSnapshot(corrupt)).toThrow(/verified target disagrees/)
    expect(resumed.inventory()).toMatchObject({ attributes: { versionLabel: '2-demo' }, version: initial.version + 2 })
    expect(resumed.engine.getSnapshot().audit.filter(event => event.entityType === 'clusterHandoff').map(event => event.action))
      .toEqual(['clusterHandoff.handoff', 'clusterHandoff.report', 'clusterHandoff.observe', 'clusterHandoff.observe'])
    await expect(resumed.send('handoff', { expectedVersion: 5, ...plan })).rejects.toMatchObject({ status: 422 })
    await resumed.send('handoff', { expectedVersion: 5, ...plan, targetVersion: '3-demo' }, 'handoff-b')
    expect(resumed.read()).toMatchObject({ state: 'handed-off', observedVersion: '2-demo', targetVersion: '3-demo' })
  })

  it('rejects inaccessible clusters, unscoped operators and invalid or concurrent transitions', async () => {
    const h = harness()
    expect(() => h.read('user-rd-data')).toThrow(expect.objectContaining({ status: 404 }))
    await expect(h.send('handoff', { expectedVersion: 1, ...plan }, 'no-write', 'user-rd-commerce')).rejects.toMatchObject({ status: 403 })
    await expect(h.send('report', { expectedVersion: 1 })).rejects.toMatchObject({ code: 'INVALID_STATE' })
    await expect(h.send('handoff', { expectedVersion: 1, ...plan, windowEnd: plan.windowStart })).rejects.toMatchObject({ status: 422 })
    const cmds = await Promise.allSettled([1, 2].map(i => h.send('handoff', { expectedVersion: 1, ...plan }, 'parallel-' + i)))
    expect(cmds.filter(result => result.status === 'fulfilled')).toHaveLength(1)
    expect(cmds.find(result => result.status === 'rejected')).toMatchObject({ reason: { code: 'VERSION_CONFLICT' } })
    await expect(h.send('observe', { expectedVersion: 2, observedVersion: plan.targetVersion })).rejects.toMatchObject({ status: 409 })
    await h.send('report', { expectedVersion: 2 })
    await expect(h.send('observe', { expectedVersion: 3, observedVersion: 'unrelated' })).rejects.toMatchObject({ status: 422 })
    expect(h.read()).toMatchObject({ state: 'reported', version: 3 })
    const restricted = h.engine.getSnapshot()
    restricted.entities.assignments = restricted.entities.assignments.filter(a => a.userId !== 'user-ops' || a.scopeId !== 'pool-aws-sg')
    await expect(harness(restricted).send('handoff', { expectedVersion: 1, ...plan }, 'parallel-1')).rejects.toMatchObject({ status: 403 })
  })
})
