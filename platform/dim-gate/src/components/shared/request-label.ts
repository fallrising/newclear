import type { Request } from '../../domain/schemas'

export const requestLabel: Record<Request['state'], string> = {
  draft: '草稿', submitted: '待審核', approved: '已核准', rejected: '已拒絕', cancelled: '已撤回',
  provisioning: '交付中', fulfilled: '已完成', failed: '交付失敗',
}
