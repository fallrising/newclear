import { z } from 'zod'
import { idSchema, nameSchema, versionSchema } from './schema-primitives.ts'

const methods = z.enum(['aws-terraform', 'aliyun-terraform', 'idc-existing', 'idc-baremetal'])
const phase = z.enum(['awaiting-instance', 'awaiting-os', 'awaiting-registration', 'registered', 'queued', 'failed', 'verified'])
export const hostInitializationSchema = z.strictObject({
  id: idSchema, version: versionSchema, name: nameSchema, provider: z.enum(['aws', 'aliyun', 'onprem']),
  method: methods, phase, attempts: z.number().int().nonnegative(),
  image: z.string().nullable(), bundle: z.string(), targetJdkVersion: z.string(), targetProbeVersion: z.string(),
  jdkVersion: z.string().nullable(),
  probeVersion: z.string().nullable(), reason: z.string().nullable(),
})
export const hostInitializationListSchema = z.strictObject({ items: z.array(hostInitializationSchema) })
export type HostInitialization = z.infer<typeof hostInitializationSchema>

// A cursor records the last applied step of each immutable v1 demo plan.
// Each host has an independent cursor. Older sessions start before the first command.
const standard = ['awaiting-registration', 'registered', 'queued', 'verified'] as const
export const hostPlansV1 = {
  'ci-aws-19': { method: 'aws-terraform', image: 'demo-aws-linux-v1', provider: 'aws', phases: ['awaiting-instance', ...standard] },
  'ci-aliyun-19': { method: 'aliyun-terraform', image: 'demo-aliyun-linux-v1', provider: 'aliyun', phases: ['awaiting-instance', ...standard] },
  'ci-onprem-19': { method: 'idc-existing', image: null, provider: 'onprem', phases: ['awaiting-registration', 'registered', 'queued', 'failed', 'queued', 'verified'] },
  'ci-onprem-20': { method: 'idc-baremetal', image: 'demo-idc-linux-v1', provider: 'onprem', phases: ['awaiting-os', ...standard] },
} as const satisfies Record<string, { method: HostInitialization['method']; image: string | null; provider: HostInitialization['provider']; phases: readonly HostInitialization['phase'][] }>
export type HostPlanId = keyof typeof hostPlansV1
const cursor = (id: HostPlanId) => z.number().int().min(0).max(hostPlansV1[id].phases.length - 1).optional()
export const hostCursorsV1Schema = z.strictObject({
  'ci-aws-19': cursor('ci-aws-19'), 'ci-aliyun-19': cursor('ci-aliyun-19'),
  'ci-onprem-19': cursor('ci-onprem-19'), 'ci-onprem-20': cursor('ci-onprem-20'),
})
