import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api, queryKey } from '../../api/client'
import { PageHeading } from '../../components/shared/page-heading'
import { ErrorState, LoadingState } from '../../components/shared/states'
import { Button } from '../../components/ui/button'
import type { HostInitialization } from '../../domain/host-initialization'

const methods = {
  'aws-terraform': ['AWS EC2', '依預登記目標建立 EC2。Terraform 選取 AMI，透過 user data 讓新主機在首次開機時註冊。'],
  'aliyun-terraform': ['阿里雲 ECS', '依預登記目標建立 ECS。Terraform 選取 ECS 鏡像，透過 user data 讓新主機在首次開機時註冊。'],
  'idc-existing': ['自建機房 · 已有 OS', '保留既有系統，由維運人員執行首次註冊腳本。'],
  'idc-baremetal': ['自建機房 · 裸機', '先透過 PXE 或遠端虛擬媒體安裝 OS，再由首次開機腳本註冊。'],
}
const stages = {
  'awaiting-instance': ['待建立 VM', '模擬 Terraform 建機'],
  'awaiting-os': ['待安裝 OS', '模擬安裝 OS'],
  'awaiting-registration': ['待註冊', '模擬首次註冊'],
  registered: ['主機 Agent 已註冊', '派送安裝任務'],
  queued: ['已派送，待主機回報', '模擬 Agent 領取並回報'],
  failed: ['分發失敗', '重試這台主機'],
  verified: ['已驗證', ''],
}

function HostCard({ host, refresh }: { host: HostInitialization; refresh: () => Promise<unknown> }) {
  const [source, description] = methods[host.method]
  const [status, action] = stages[host.phase]
  const update = useMutation({
    mutationFn: () => host.phase === 'failed'
      ? api.retryHostInitialization(host.id, host.version)
      : api.advanceHostInitialization(host.id, host.version),
    onSettled: async () => { await refresh() },
  })
  return <article className="panel host-card" aria-label={source}>
    <div className="panel-title"><h2>{source}</h2><span className="tag" role="status">{status}</span></div>
    <Link to={`/ops/cmdb/${encodeURIComponent(host.id)}`}>{host.name}</Link>
    <p>{description}</p>
    <dl className="detail-list">
      <div><dt>系統鏡像</dt><dd>{host.image ?? '沿用現有 OS'}</dd></div>
      <div><dt>目標版本</dt><dd>JDK {host.targetJdkVersion} · SkyWalking {host.targetProbeVersion}</dd></div>
      <div><dt>OSS 清單</dt><dd><code>{host.bundle}</code></dd></div>
      <div><dt>派送次數</dt><dd>{host.attempts}</dd></div>
      <div><dt>主機回報</dt><dd>{host.jdkVersion && host.probeVersion
        ? `JDK ${host.jdkVersion}，目標 JVM 已載入 SkyWalking Java Agent ${host.probeVersion}`
        : '尚無成功驗證紀錄'}</dd></div>
    </dl>
    {host.reason && <p role="alert">{host.reason}</p>}
    {update.isError && <ErrorState error={update.error} title="主機操作失敗" />}
    {action && <Button disabled={update.isPending} onClick={() => update.mutate()}>{action}</Button>}
  </article>
}

export function HostInitializationPage() {
  const hosts = useQuery({ queryKey: queryKey('host-initializations'), queryFn: () => api.listHostInitializations() })
  return <>
    <PageHeading eyebrow="OPS · CMDB" title="主機初始化與軟體分發"
      description="AWS EC2、阿里雲 ECS 與機房主機都能安裝管理 Agent。逐機演練註冊、派送 OSS 清單，以及 JDK 與 JVM 探針驗證。"
      action={<Button asChild variant="outline"><Link to="/ops/cmdb">返回 CMDB</Link></Button>} />
    {hosts.isPending ? <LoadingState /> : hosts.isError ? <ErrorState error={hosts.error} onRetry={() => void hosts.refetch()} /> :
      <div className="host-grid">{hosts.data.items.map(host => <HostCard key={host.id} host={host} refresh={hosts.refetch} />)}
        {!hosts.data.items.length && <p>目前資源池內沒有可初始化的示範主機。</p>}</div>}
  </>
}
