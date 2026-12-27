import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, queryKey } from '../../api/client'
import { ErrorState, LoadingState } from '../../components/shared/states'
import { Button } from '../../components/ui/button'
import type { ClusterHandoffView } from '../../domain/cluster-handoff'
import { dateLabel, isMissing } from './shared'

const statusLabel = {
  idle: '尚未交接',
  'handed-off': '已交接，等待外部團隊執行',
  reported: '外部已回報完成，待觀測',
  verified: '已觀測到目標版本',
}
const nextOwner = {
  idle: 'Ops 提出交接',
  'handed-off': '外部團隊執行升級並回報',
  reported: 'Ops 核對來源觀測',
  verified: '本次升級已驗證',
}

function CreateHandoff({ submit, busy }: { submit: (target: string, start: string, end: string) => void; busy: boolean }) {
  const [target, setTarget] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const invalidWindow = !!start && !!end && end <= start
  const send = (event: FormEvent) => {
    event.preventDefault()
    if (invalidWindow || !target.trim()) return
    submit(target.trim(), new Date(start + 'Z').toISOString(), new Date(end + 'Z').toISOString())
  }
  return <form className="panel-filters cluster-window" onSubmit={send}>
    <label>目標版本<input required maxLength={64} placeholder="例如 2-demo" value={target} onChange={event => setTarget(event.target.value)} /></label>
    <label>維護開始（UTC）<input required type="datetime-local" value={start} onChange={event => setStart(event.target.value)} /></label>
    <label>維護結束（UTC）<input required type="datetime-local" value={end} onChange={event => setEnd(event.target.value)} /></label>
    {invalidWindow && <p role="alert">維護結束時間須晚於開始時間。</p>}
    <Button type="submit" disabled={busy || !start || !end || !target.trim() || invalidWindow}>建立升級交接</Button>
  </form>
}

function HandoffDetails({ view }: { view: ClusterHandoffView }) {
  const client = useQueryClient()
  const command = useMutation({
    mutationFn: (operation: () => Promise<unknown>) => operation(),
    onSettled: async () => { await client.invalidateQueries() },
  })
  return <section className="panel" aria-label="叢集升級交接">
    <div className="panel-title"><h2>叢集升級交接</h2><span className="tag" role="status">{statusLabel[view.state]}</span></div>
    <dl className="detail-list">
      <div><dt>升級負責團隊</dt><dd>{view.owner}</dd></div>
      <div><dt>原生資源 ID</dt><dd><code>{view.externalId}</code></dd></div>
      <div><dt>目前觀測版本</dt><dd><code>{view.observedVersion}</code></dd></div>
      <div><dt>最後觀測時間</dt><dd>{dateLabel(view.observedAt)}</dd></div>
      <div><dt>下一步</dt><dd>{nextOwner[view.state]}</dd></div>
      {view.targetVersion && <div><dt>交接目標版本</dt><dd><code>{view.targetVersion}</code></dd></div>}
      {view.windowStart && view.windowEnd && <div><dt>預定維護時段（UTC）</dt><dd>{view.windowStart.slice(0, 16).replace('T', ' ')} 至 {view.windowEnd.slice(0, 16).replace('T', ' ')}</dd></div>}
    </dl>
    {command.isError && <ErrorState error={command.error} title="交接紀錄更新失敗" />}
    {view.canManage && (view.state === 'idle' || view.state === 'verified') && <CreateHandoff busy={command.isPending}
      submit={(targetVersion, windowStart, windowEnd) => command.mutate(() => api.createClusterHandoff(view.ciId, { expectedVersion: view.version, targetVersion, windowStart, windowEnd }))} />}
    {view.canManage && view.state === 'handed-off' && <Button disabled={command.isPending} onClick={() => command.mutate(() => api.reportClusterHandoff(view.ciId, view.version))}>模擬外部團隊回報完成</Button>}
    {view.canManage && view.state === 'reported' && view.targetVersion && <div className="resource-action-row">
      {[view.observedVersion, view.targetVersion].map(version => <Button key={version} variant="outline" disabled={command.isPending}
        onClick={() => command.mutate(() => api.observeClusterHandoff(view.ciId, view.version, version))}>模擬觀測 {version}</Button>)}
    </div>}
  </section>
}

export function ClusterHandoff({ ciId, summary = false }: { ciId: string; summary?: boolean }) {
  const query = useQuery({ queryKey: queryKey('cluster-handoff', ciId), queryFn: () => api.getClusterHandoff(ciId), retry: false })
  if (query.isPending) return <LoadingState label="讀取升級交接…" />
  if (isMissing(query.error)) return null
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} title="無法讀取升級交接" />
  if (summary) return <p>叢集版本 <code>{query.data.observedVersion}</code> · {statusLabel[query.data.state]} · {query.data.owner}</p>
  return <HandoffDetails key={ciId} view={query.data} />
}
