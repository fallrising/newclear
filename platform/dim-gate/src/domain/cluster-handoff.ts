import { z } from 'zod'
import { idSchema, timestampSchema, versionSchema } from './schema-primitives.ts'

export const demoHandoffClusterId = 'w2-ci-k8s-aws'
const releaseLabel = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/)
const windowFields = { targetVersion: releaseLabel, windowStart: timestampSchema, windowEnd: timestampSchema }
const orderedWindow = ({ windowStart, windowEnd }: { windowStart: string; windowEnd: string }) =>
  Date.parse(windowStart) < Date.parse(windowEnd)
const windowError = { message: '維護時段的結束時間必須晚於開始時間。', path: ['windowEnd'] }

export const clusterHandoffInputSchema = z.strictObject({ expectedVersion: versionSchema, ...windowFields })
  .refine(orderedWindow, windowError)
export const clusterObservationInputSchema = z.strictObject({ expectedVersion: versionSchema, observedVersion: releaseLabel })

// Current observed software and sample time are stored on the shared CMDB CI.
export const clusterHandoffRecordSchema = z.strictObject({
  version: versionSchema, state: z.enum(['handed-off', 'reported', 'verified']), ...windowFields,
}).refine(orderedWindow, windowError)

export const clusterHandoffViewSchema = z.strictObject({
  ciId: idSchema, externalId: idSchema, owner: z.string(), version: versionSchema,
  observedVersion: idSchema, observedAt: timestampSchema.nullable(), state: z.enum(['idle', 'handed-off', 'reported', 'verified']),
  targetVersion: releaseLabel.nullable(), windowStart: timestampSchema.nullable(), windowEnd: timestampSchema.nullable(),
  canManage: z.boolean(),
})
export type ClusterHandoffView = z.infer<typeof clusterHandoffViewSchema>
