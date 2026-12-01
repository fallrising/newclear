import { useState } from 'react'
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import { api, queryKey } from '../../api/client'
import { demoClockMutationKey } from '../../api/query-definitions'
import type { GuideView, Request, SessionView } from '../../domain/schemas'
import { canPerformProjectAction } from '../../domain/policy'
import { requestLabel } from '../../components/shared/request-label'
import { Button } from '../../components/ui/button'
import { ErrorState, LoadingState } from '../../components/shared/states'

// Only request states with an unambiguous next destination get a featured step.
const requestFocus: Partial<Record<Request['state'], { step: string; message: string; link: string }>> = {
  draft: { step: 'request', message: '草稿尚未提交。', link: '查看申請草稿' },
  submitted: { step: 'provision', message: '等待 Ops 核對用途與容量。', link: '開啟待審申請' },
  approved: { step: 'provision', message: '已核准，等待 Ops 啟動交付。', link: '查看已核准申請' },
  provisioning: { step: 'provision', message: '交付作業進行中，可用示範時鐘推進。', link: '前往演示時鐘' },
  failed: { step: 'provision', message: '交付失敗，可查看交付作業紀錄。', link: '查看交付紀錄' },
}

export function GuideStory({ data, session, pinned, onTrack, selectorRef, storageNotice }: {
  data: GuideView; session: SessionView; pinned: boolean; onTrack: (selector: HTMLSelectElement) => void
  selectorRef: (selector: HTMLSelectElement | null) => void; storageNotice: string
}) {
  const client = useQueryClient()
  const request = data.requests.find(item => item.id === data.requestId)
  const focus = pinned && request ? requestFocus[request.state] : undefined
  const focusIndex = data.steps.findIndex(step => step.id === focus?.step && !!step.route)
  const currentStep = data.steps[focusIndex]
  const followRequest = pinned || !!request
  const unavailable = pinned && !request
  const terminal = request?.state === 'cancelled' || request?.state === 'rejected'
  const applications = useQuery({ enabled: !pinned, queryKey: queryKey('applications', null, { pageSize: 100 }), queryFn: () => api.listApplications({ pageSize: 100 }) })
  const [selectedApp, setSelectedApp] = useState('')
  const [selectedEnv, setSelectedEnv] = useState('')
  const [notice, setNotice] = useState('')
  const applicationId = followRequest ? data.applicationId ?? '' : selectedApp || data.applicationId || applications.data?.items[0]?.id || ''
  const application = useQuery({ queryKey: queryKey('application', applicationId), queryFn: () => api.getApplication(applicationId), enabled: !!applicationId })
  const environments = application.data?.environments ?? []
  const environmentId = followRequest ? data.environmentId ?? '' : selectedEnv || (environments.some(env => env.id === data.environmentId) ? data.environmentId! : environments.find(env => env.activeReleaseId)?.id) || environments[0]?.id || ''
  const environment = environments.find(env => env.id === environmentId)
  const authorized = !!application.data && !!environment && canPerformProjectAction(session, 'observation.read', application.data.application.projectId, environment.stage)
  const clockPending = useIsMutating({ mutationKey: demoClockMutationKey }) > 0
  const scenario = useMutation({ mutationKey: demoClockMutationKey, mutationFn: async (scenarioKey: 'post-release-latency' | 'recovery-samples') => {
    const receipt = await api.setScenario(scenarioKey, { environmentId })
    await client.invalidateQueries()
    return receipt
  } })
  const inject = async (key: 'post-release-latency' | 'recovery-samples') => {
    setNotice('')
    try { await scenario.mutateAsync(key); setNotice(key === 'post-release-latency' ? '已注入三個一分鐘異常樣本；可前往觀測與事件詳情。' : '已注入三個一分鐘健康樣本；事件結果依觀測規則更新。') } catch { /* The API error is displayed; no automatic command retry. */ }
  }
  return <section className="panel guide-story">
    <div className="panel-title"><h2>發布與恢復故事</h2><span className="tag">依資料判定進度</span></div>
    {!pinned && <p className="muted">依下列角色完成同一條交付流程。完成標記來自已保存的狀態與稽核，切換身分不會直接完成步驟。</p>}
    <div className="guide-tracking"><div className="guide-picker-heading"><label htmlFor="guide-tracked-request">追蹤申請</label>
      {pinned && request && <span className="tag">此分頁已固定</span>}</div>
      <select ref={selectorRef} id="guide-tracked-request" value={pinned ? request?.id ?? 'unavailable' : ''} disabled={clockPending} onChange={event => onTrack(event.currentTarget)}>
        <option value="">自動顯示最近的有效申請</option>
        {unavailable && <option value="unavailable" disabled>原追蹤申請不可用</option>}
        {data.requests.map(item => <option key={item.id} value={item.id}>{item.id} · {requestLabel[item.state]} · {item.environmentName}</option>)}
      </select>
      {(!pinned || !request) && <p role="status">{unavailable ? '目前無法讀取原追蹤申請。可選擇另一張可見申請，或切回有權限的身分。'
        : request ? `目前自動顯示 ${request.id} · ${requestLabel[request.state]}`
        : '提交環境申請後，可在這裡選擇要追蹤的編號。'}</p>}
      {terminal && <p>流程已終止。{data.terminalReason && `操作理由：${data.terminalReason}`} 選擇另一張申請可繼續交付故事。</p>}
      {storageNotice && <p role="alert">{storageNotice}</p>}
    </div>
    {currentStep?.route && focus && <section className="guide-current-step" aria-label="目前步驟" data-testid={`guide-step-${currentStep.id}`} data-completed={currentStep.completed}>
      <h3><span className="step-number">{String(focusIndex + 1).padStart(2, '0')}</span>{currentStep.title}</h3>
      <p>{focus.message}</p>
      <Button asChild size="sm">{request?.state === 'provisioning'
        ? <a href="#clock-ticks">{focus.link}<ArrowRight size={14} aria-hidden="true" /></a>
        : <Link to={currentStep.route}>{focus.link}<ArrowRight size={14} aria-hidden="true" /></Link>}</Button>
    </section>}
    <details className="guide-preparation guide-setup" open={!pinned}><summary>演示準備與稽核</summary><p>先以 Admin 檢查目錄與 scope、儲存一個導航名稱，再以 Ops 篩選三種來源並查看共享依賴。這些檢查連結不代表已執行操作；下方進度只依保存的交付證據判定。</p><div className="guide-scenario-actions">
      {session.centers.includes('admin') && <><Button asChild variant="outline"><Link to="/admin/catalog">檢查服務目錄</Link></Button><Button asChild variant="outline"><Link to="/admin/access">檢查角色範圍</Link></Button><Button asChild variant="outline"><Link to="/admin/navigation">設定導航名稱</Link></Button><Button asChild variant="outline"><Link to="/admin/audit">查看完整管理稽核</Link></Button></>}
      {session.centers.includes('ops') && <><Button asChild variant="outline"><Link to="/ops/cmdb">檢查三種資源來源</Link></Button><Button asChild variant="outline"><Link to="/ops/topology">檢查共享依賴</Link></Button></>}
    </div><p className="muted">各筆申請、發布與事件詳情均保留目前授權可讀的稽核。完成故事後可使用本頁的「重置示範」回到基線。</p></details>
    <ol>{data.steps.map((step, index) => index !== focusIndex && <li key={step.id} data-testid={`guide-step-${step.id}`} data-completed={step.completed}>
      <span className="step-number" aria-hidden="true">{step.completed ? <Check size={18} /> : String(index + 1).padStart(2, '0')}</span>
      <div><h3>{step.title}</h3><span className="tag">{step.persona === 'any' ? '任一授權角色' : step.persona.toUpperCase()}</span> <strong>{step.completed ? '已完成' : terminal ? '已終止' : '待完成'}</strong><p>{step.description}</p>
        {step.route && <Button asChild size="sm" variant="outline"><Link to={step.route}>前往此步驟<ArrowRight size={14} aria-hidden="true" /></Link></Button>}
      </div>
    </li>)}</ol>
    <section className="guide-preparation"><h2>Redis／Kafka 資源故事</h2><p>RD 從服務目錄提出資源需求；Ops 核對影響與配額，審批後另行啟動執行。共用時鐘完成驗證後，服務資源頁與專業頁會顯示相同的綁定及來源。執行失敗保留原始歷史，重新送審需要新決策。</p><div className="guide-scenario-actions">{session.centers.includes('rd') && <><Button asChild variant="outline"><Link to="/rd/catalog">提出資源需求</Link></Button><Button asChild variant="outline"><Link to="/rd/requests?source=change">追蹤我的資源工作單</Link></Button></>}{session.centers.includes('ops') && <><Button asChild variant="outline"><Link to="/ops/requests?source=change">處理資源審批</Link></Button><Button asChild variant="outline"><Link to="/ops/caches">查看 Redis 共享資源</Link></Button><Button asChild variant="outline"><Link to="/ops/messaging">查看 Kafka 資源</Link></Button><Button asChild variant="outline"><Link to="/ops/clusters">查看 Kubernetes 唯讀摘要</Link></Button></>}{session.centers.includes('admin') && <Button asChild variant="outline"><Link to="/admin/catalog">管理資源模板</Link></Button>}</div><p className="muted">全部操作使用示範資料；這些入口不代表已完成流程，不連接真實資源。</p></section>
    <div className="guide-scenarios"><h2>觀測情境控制</h2><p>明示注入示範樣本，每次推進三分鐘模擬時間。這些數值不是實際監測結果；無需連接外部 APM。</p>
      {pinned ? <p>情境應用：{application.data?.application.name ?? data.applicationId ?? '尚無目標'}</p>
        : applications.isPending ? <LoadingState /> : applications.isError ? <ErrorState error={applications.error} onRetry={() => void applications.refetch()} /> : <label>情境應用<select aria-label="情境應用" value={applicationId} disabled={clockPending} onChange={event => { setSelectedApp(event.target.value); setSelectedEnv(''); setNotice('') }}>{applications.data.items.filter(app => !followRequest || app.id === applicationId).map(app => <option key={app.id} value={app.id}>{app.name}</option>)}</select></label>}
      {application.isPending && applicationId ? <LoadingState /> : application.isError ? <ErrorState error={application.error} onRetry={() => void application.refetch()} /> : pinned ? <p>情境環境：{environment ? `${environment.name} · ${environment.id}` : '尚無可用的追蹤環境'}</p> : <label>情境環境<select aria-label="情境環境" value={environmentId} disabled={clockPending} onChange={event => { setSelectedEnv(event.target.value); setNotice('') }}>{(!followRequest || !environmentId) && <option value="">選擇環境</option>}{environments.filter(env => !followRequest || env.id === environmentId).map(env => <option key={env.id} value={env.id}>{env.name} · {env.stage} · {env.status}</option>)}</select></label>}
      <div className="guide-scenario-actions"><Button disabled={clockPending || !authorized || !environment?.activeReleaseId || environment.status !== 'ready'} onClick={() => void inject('post-release-latency')}>注入發布後延遲</Button><Button variant="outline" disabled={clockPending || !authorized || !environment?.activeReleaseId} onClick={() => void inject('recovery-samples')}>注入恢復樣本</Button></div>
      <p className="muted">異常注入需要目前成功發布與閒置環境。恢復樣本僅供仍有活動事件的替代演示分支；一般回滾會在健康檢查成功後排程樣本，每 60 ticks 一筆，第三筆才解除事件。</p>
      {environment && !authorized && <p>目前身分沒有此環境的 RD／Ops 觀測情境操作權限。</p>}
      {scenario.isError && <ErrorState error={scenario.error} title="情境未套用" />}
      <p role="status">{notice}</p>
    </div>
  </section>
}
