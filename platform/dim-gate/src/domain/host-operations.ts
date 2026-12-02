import type { CommandInput } from './command-input-schemas'
import { versionCommandSchema } from './command-input-schemas'
import { fail, forbidden, notFound, parse } from './engine-shared'
import { hostPlansV1, type HostInitialization, type HostPlanId } from './host-initialization'
import type { Policy } from './policy'
import type { CI, Snapshot } from './schema-models'

const bundle = { manifest: 'oss://dim-gate-demo/host-bundles/jvm-observability/v1/manifest.json', jdk: '21.0.6', probe: '9.3.0' } as const
function isPlanned(ci: CI): ci is CI & { id: HostPlanId } {
  if (ci.kind !== 'compute' || !Object.hasOwn(hostPlansV1, ci.id)) return false
  const plan = hostPlansV1[ci.id as HostPlanId]
  return ci.provider === plan.provider && (plan.method !== 'idc-baremetal' || ci.attributes.hypervisor === 'baremetal')
}

function project(snapshot: Snapshot, ci: CI & { id: HostPlanId }): HostInitialization {
  const plan = hostPlansV1[ci.id]
  const cursor = snapshot.hostCursorsV1?.[ci.id] ?? 0
  const phase = plan.phases[cursor]
  return { id: ci.id, name: ci.name, provider: ci.provider, method: plan.method, image: plan.image,
    version: cursor + 1, phase, attempts: plan.phases.slice(0, cursor + 1).filter(step => step === 'queued').length,
    bundle: bundle.manifest, targetJdkVersion: bundle.jdk, targetProbeVersion: bundle.probe,
    jdkVersion: phase === 'verified' ? bundle.jdk : null, probeVersion: phase === 'verified' ? bundle.probe : null,
    reason: phase === 'failed' ? '模擬 OSS 讀取逾時，主機尚未取得完整交付清單。' : null }
}

export function listHostInitializations(snapshot: Snapshot, policy: Policy) {
  if (!policy.centers.includes('ops')) forbidden()
  const hosts = snapshot.entities.cis.filter(isPlanned).filter(ci => policy.canWriteCi(ci))
  return { items: hosts.map(ci => project(snapshot, ci)) }
}

export function prepareHostInitialization(snapshot: Snapshot, policy: Policy, input: CommandInput) {
  if (input.method.toUpperCase() !== 'POST') return undefined
  const match = /^\/host-initializations\/([^/]+)\/(advance|retry)$/.exec(input.path)
  if (!match) return undefined
  if (!policy.centers.includes('ops')) forbidden()
  const ci = snapshot.entities.cis.find(row => row.id === match[1])
  if (!ci || !isPlanned(ci) || !policy.canWriteCi(ci)) return notFound()
  const body = parse(versionCommandSchema, input.body)
  const host = project(snapshot, ci)
  return { apply(next: Snapshot) {
    if (body.expectedVersion !== host.version) fail(409, 'VERSION_CONFLICT', '主機進度已變更，請重新讀取。')
    if (host.phase === 'verified' || (host.phase === 'failed') !== (match[2] === 'retry'))
      fail(409, 'INVALID_STATE', '這台主機目前無法執行指定操作。')
    next.hostCursorsV1 ??= {}
    next.hostCursorsV1[ci.id] = host.version
    const updated = project(next, ci)
    const entityType = 'hostInitialization'
    return { entityType, entityId: ci.id, entityVersion: updated.version, changed: [{ entityType, entityId: ci.id }],
      action: `hostInitialization.${match[2] === 'retry' ? 'retry' : updated.phase}`, reason: updated.reason ?? undefined,
      fields: [`phase: ${host.phase} → ${updated.phase}`, `manifest: ${bundle.manifest}`],
      correlationId: `corr-host-${ci.id}`, operationId: undefined, projectIds: [], poolIds: [ci.poolId], stages: [] }
  } }
}
