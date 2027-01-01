# Adapter contract v1

An adapter is an ES module exporting one named object (`kafka`, `redis`, `mysql`). No runtime dependencies. All visible content is Traditional Chinese with normal product terms. State is JSON data, with no functions, Map, Set, undefined, NaN or Infinity. `initialState()` always returns a new object. `transition()` must not mutate its input and must not read time, DOM, randomness, network or global state.

```js
export const example = {
  id: 'example', title: 'Example', subtitle: '一句用途',
  description: '這個模型要解釋的機制', accent: '#c67c37',
  initialState() { return { reads: 0 }; },
  actions: [{ id: 'read', label: '讀取資料', description: '預期操作', kind: 'primary' }],
  transition(state, actionId) {
    if (actionId !== 'read') throw new Error('未知操作');
    return { state: { reads: state.reads + 1 }, event: {
      title: '發生了什麼', actor: '元件名稱', reason: '為什麼發生或拒絕',
      level: 'info', focus: ['client'], links: ['read-path'],
      changes: [{ field: 'reads', before: state.reads, after: state.reads + 1 }]
    }};
  },
  view(state) { return {
    summary: '目前狀態與下一個觀察點',
    metrics: [{ label: '邏輯操作數', value: state.reads }],
    nodes: [{ id: 'client', label: 'Client', role: '應用', status: 'healthy',
      x: 40, y: 180, details: [{ label: '狀態', value: '待命' }],
      explanation: '此元件的責任與限制' },
      { id: 'cache', label: 'Cache', role: '範例節點', status: 'healthy',
        x: 430, y: 180, details: [{ label: '讀取次數', value: state.reads }],
        explanation: '只記錄範例讀取次數，不模擬真實快取語義' }],
    edges: [{ id: 'read-path', from: 'client', to: 'cache', label: 'GET' }]
  }; },
  scenarios: [{ id: 'example-flow', title: '情境標題', description: '情境目的',
    question: '播放前的預測問題', answer: '觀看後的解釋',
    steps: [{ action: 'read', caption: '這一步要看什麼' }] }],
  assumptions: ['固定條件'], limitations: ['沒有模擬的機制'],
  sources: [{ title: '官方來源', url: 'https://example.com/docs' }]
};
```

上方是介面示意，實際 adapter 須補齊下列至少兩個情境與正式來源要求。

## Exact boundaries

- `actions[].kind`: `primary`, `normal`, `fault`, `recovery`。未知 action 拋出 Error；已知但當下不允許的操作回傳不變 state 及 warning event，不靜默忽略。
- `event.level`: `info`, `success`, `warning`。focus／links 只能指向本模型 view 既有 ID；changes 至少說明一個真正變動，拒絕時可為空陣列。不得聲稱失敗就一定沒有遠端副作用：本模型沒有遠端。
- `nodes[].status`: `healthy`, `busy`, `warning`, `offline`。SVG 畫布 1040×540；node top-left x=30..810，y=30..360；前面板約 180×140。細節前四列展示於機櫃，其餘由 inspector 呈現。
- `details[].value`／metrics value：字串或有限數字。explanation 為文字，不含 HTML。
- `edges`: 經 node ID 表達實際模型關係，沒有虛構 QPS／latency。
- `scenarios`: 從同一 initialState 起跑；每個 step 是真 action，同時支援自由探索。至少兩個情境，結尾結果以測試驗證。不可只套用預存結果。
- 增加模組只需要新 adapter、測試、registry entry；共用 engine／renderer 不應新增 middleware-specific if 分支。
- engine 保留至多 200 個操作。到上限顯示錯誤並要求重設，不靜默丟掉歷史。

## Semantic acceptance

Kafka 成功 produce 模型將該步資料複製至所有當前 ISR；minISR 是門檻。重新啟動的 replica 追上前不可回 ISR。consumer 已完成的外部副作用在 consumer crash 後保留。

Redis 的一般讀取不延長 TTL，過期後的 read 必須 miss；TTL 是邏輯有效性，不代表精確的實體記憶體釋放排程。

MySQL waiter 保存待執行 UPDATE 的 delta，不保存根據舊資料算出的結果；獲鎖後使用可更新的目前值。commit／rollback 釋放自己的鎖；等待者接棒後仍須另行 commit。
