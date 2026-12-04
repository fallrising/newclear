import { clusterHandoffInputSchema, clusterObservationInputSchema, demoHandoffClusterId, type ClusterHandoffView } from './cluster-handoff'
import { versionCommandSchema, type CommandInput } from './command-input-schemas'
import { clockIso, fail, forbidden, notFound, parse } from './engine-shared'
import type { Policy } from './policy'
import type { Snapshot } from './schema-models'

function findCluster(snapshot: Snapshot, policy: Policy, ciId: string) {
  const ci = snapshot.entities.cis.find(row => row.id === ciId && row.id === demoHandoffClusterId && row.kind === 'cluster')
  if (!ci || !policy.canReadCi(ci) || typeof ci.attributes.versionLabel !== 'string') return notFound()
  return ci
}

export function clusterHandoffView(snapshot: Snapshot, policy: Policy, ciId: string): ClusterHandoffView {
  const ci = findCluster(snapshot, policy, ciId)
  const record = snapshot.clusterHandoff
  return {
    ciId, externalId: ci.externalId, owner: '雲平台團隊', version: record?.version ?? 1,
    state: record?.state ?? 'idle', observedVersion: String(ci.attributes.versionLabel), observedAt: ci.observedAt,
    targetVersion: record?.targetVersion ?? null, windowStart: record?.windowStart ?? null, windowEnd: record?.windowEnd ?? null,
    canManage: policy.canWriteCi(ci),
  }
}

export function prepareClusterHandoff(snapshot: Snapshot, policy: Policy, input: CommandInput) {
  const match = /^\/cluster-handoffs\/([^/]+)\/(handoff|report|observe)$/.exec(input.path)
  if (!match || input.method.toUpperCase() !== 'POST') return undefined
  const [, ciId, action] = match
  const current = clusterHandoffView(snapshot, policy, ciId)
  if (!current.canManage) forbidden()
  const handoff = action === 'handoff' ? parse(clusterHandoffInputSchema, input.body) : undefined
  const observation = action === 'observe' ? parse(clusterObservationInputSchema, input.body) : undefined
  const body = handoff ?? observation ?? parse(versionCommandSchema, input.body)

  return { apply(next: Snapshot) {
    if (body.expectedVersion !== current.version) fail(409, 'VERSION_CONFLICT', '交接紀錄已有更新，請重新讀取。')
    const entityType = 'clusterHandoff', version = current.version + 1
    const ci = findCluster(next, policy, ciId)
    const changed = [{ entityType, entityId: ciId }]
    let fields: string[]
    if (handoff) {
      if (current.state !== 'idle' && current.state !== 'verified') fail(409, 'INVALID_STATE', '此叢集已有進行中的升級交接。')
      if (handoff.targetVersion === current.observedVersion) fail(422, 'VALIDATION_ERROR', '目標版本與目前觀測版本相同。')
      const { targetVersion, windowStart, windowEnd } = handoff
      next.clusterHandoff = { version, targetVersion, windowStart, windowEnd, state: 'handed-off' }
      fields = [`交接至 ${current.owner}（${ci.externalId}）`, `目標版本 ${targetVersion}`, `維護時段 ${windowStart} 至 ${windowEnd}`]
    } else {
      const record = next.clusterHandoff
      if (!record) return fail(409, 'INVALID_STATE', '請先建立交接。')
      if (observation) {
        if (record.state !== 'reported') fail(409, 'INVALID_STATE', '請先登錄外部完成回報。')
        const sampled = observation.observedVersion
        if (sampled !== current.observedVersion && sampled !== record.targetVersion) fail(422, 'VALIDATION_ERROR', '此版本不在可用的示範觀測樣本中。')
        ci.attributes.versionLabel = sampled
        ci.observedAt = ci.updatedAt = clockIso(next.logicalClock)
        ci.version++
        record.state = sampled === record.targetVersion ? 'verified' : 'reported'
        fields = [`觀測到 ${sampled}（${ci.observedAt}）`, `目標版本 ${record.targetVersion}`, record.state]
        changed.push({ entityType: 'ci', entityId: ciId })
      } else {
        if (record.state !== 'handed-off') fail(409, 'INVALID_STATE', '目前沒有等待外部回報的交接。')
        record.state = 'reported'
        fields = [`${current.owner} 已回報完成`, `目標版本 ${record.targetVersion}`]
      }
      record.version = version
    }
    return { entityType, entityId: ciId, entityVersion: version, changed, fields, action: `clusterHandoff.${action}`,
      correlationId: `corr-handoff-${ciId}`, operationId: undefined, reason: undefined, projectIds: [], poolIds: [ci.poolId], stages: [] }
  } }
}
