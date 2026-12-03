import { describe, expect, it } from 'vitest'
import { readStoredSnapshot } from '../demo/migrations'
import { createSeed } from '../demo/seed'
import { createEngine } from './engine'
import { hostInitializationListSchema } from './host-initialization'

const aws = 'ci-aws-19', idc = 'ci-onprem-19', bare = 'ci-onprem-20'
function harness(snapshot = createSeed('host-test')) {
  const engine = createEngine(snapshot, () => {})
  let n = 0
  const list = (actor = 'user-ops') => hostInitializationListSchema.parse(engine.read('/host-initializations', new URLSearchParams(), actor)).items
  const host = (id: string) => list().find(row => row.id === id)!
  const command = (id: string, action = 'advance', expectedVersion = host(id).version, key = `host-${++n}`, actorId = 'user-ops') =>
    engine.command({ actorId, sessionId: snapshot.sessionId, path: `/host-initializations/${id}/${action}`, method: 'POST', key, body: { expectedVersion } })
  return { engine, list, host, command }
}

describe('host bootstrap and pinned package installation', () => {
  it('registers cloud instances and provisions the OS first on the bare-metal fixture', async () => {
    const h = harness()
    expect(h.list().map(row => row.method)).toEqual(['aws-terraform', 'aliyun-terraform', 'idc-existing', 'idc-baremetal'])
    for (const id of [aws, 'ci-aliyun-19']) {
      expect(h.host(id).phase).toBe('awaiting-instance')
      await h.command(id)
      expect(h.host(id).phase).toBe('awaiting-registration')
    }
    expect(h.host(bare).phase).toBe('awaiting-os')
    await h.command(bare)
    expect(h.host(bare).phase).toBe('awaiting-registration')
    for (const id of [aws, 'ci-aliyun-19', bare]) {
      for (const phase of ['registered', 'queued', 'verified']) {
        await h.command(id)
        expect(h.host(id).phase).toBe(phase)
      }
      expect(h.host(id)).toMatchObject({ attempts: 1, jdkVersion: '21.0.6', probeVersion: '9.3.0' })
    }
  })

  it('replays a command once, checks versions, and retries only the failed host across reloads', async () => {
    const h = harness(), other = h.host(aws)
    const receipt = await h.command(idc, 'advance', 1, 'register')
    expect(await h.command(idc, 'advance', 1, 'register')).toEqual(receipt)
    await expect(h.command(idc, 'advance', 1, 'other')).rejects.toMatchObject({ code: 'VERSION_CONFLICT' })
    await expect(h.command(idc, 'retry')).rejects.toMatchObject({ code: 'INVALID_STATE' })
    await h.command(idc)
    await h.command(idc)
    const failed = h.host(idc)
    expect(failed).toMatchObject({ phase: 'failed', attempts: 1, probeVersion: null, jdkVersion: null })
    const next = harness(readStoredSnapshot(h.engine.getSnapshot()))
    await expect(next.command(idc)).rejects.toMatchObject({ code: 'INVALID_STATE' })
    await next.command(idc, 'retry')
    expect(next.host(idc)).toMatchObject({ phase: 'queued', attempts: 2, bundle: failed.bundle })
    await next.command(idc, 'advance', next.host(idc).version, 'verify-after-retry')
    expect(next.host(idc)).toMatchObject({ phase: 'verified', probeVersion: '9.3.0' })
    expect(next.host(aws)).toEqual(other)
    expect(next.engine.getSnapshot().audit.at(-1)).toMatchObject({ entityId: idc, action: 'hostInitialization.verified', scopeSnapshot: { poolIds: ['pool-idc-sg'] } })
  })

  it('rechecks the current Ops pool before returning data or replaying a write', async () => {
    const h = harness()
    expect(() => h.list('user-rd-commerce')).toThrow(expect.objectContaining({ status: 403 }))
    await h.command(aws, 'advance', 1, 'register')
    const s = h.engine.getSnapshot()
    s.entities.assignments = s.entities.assignments.filter(g => !(g.userId === 'user-ops' && g.scopeId === 'pool-aws-sg'))
    const restricted = harness(s)
    expect(restricted.list().map(row => row.id)).not.toContain(aws)
    await expect(restricted.command(aws, 'advance', 1, 'register')).rejects.toMatchObject({ status: 404 })
  })

  it('upgrades only untouched W5 fixture hardware, once, and preserves edited hosts', () => {
    const s = createSeed('pre-bootstrap')
    delete s.hostCursorsV1
    const original = s.entities.cis.find(ci => ci.id === bare)!
    original.attributes.hypervisor = 'kvm'
    const edited = s.entities.cis.find(ci => ci.id === idc)!
    edited.version++
    edited.attributes.hypervisor = 'kvm'
    const upgraded = readStoredSnapshot(s)
    expect(harness(upgraded).host(bare)).toMatchObject({ phase: 'awaiting-os' })
    expect(upgraded.entities.cis.find(ci => ci.id === idc)!.attributes.hypervisor).toBe('kvm')
    expect(original.attributes.hypervisor).toBe('kvm')
    upgraded.entities.cis.find(ci => ci.id === bare)!.attributes.hypervisor = 'kvm'
    expect(harness(readStoredSnapshot(upgraded)).list().map(row => row.id)).not.toContain(bare)
    original.attributes.cpu = 8
    expect(harness(readStoredSnapshot(s)).list().map(row => row.id)).not.toContain(bare)
  })
})
