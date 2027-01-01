const BROKERS = ['a', 'b', 'c'];

function atPath(state, field) {
  return field.split('.').reduce((value, key) => value[key], state);
}

function outcome(previous, state, event, fields = []) {
  const changes = fields.map((field) => ({
    field, before: atPath(previous, field), after: atPath(state, field),
  })).filter(({ before, after }) => JSON.stringify(before) !== JSON.stringify(after));
  return {
    state,
    event: { level: 'info', focus: [], links: [], ...event, changes },
  };
}

function reject(state, title, actor, reason, focus) {
  return outcome(state, state, { title, actor, reason, focus, level: 'warning' });
}

function writeAllowed(state) {
  return state.replicas[state.leader].online && state.isr.length >= state.minISR;
}

function produce(state) {
  if (!writeAllowed(state)) {
    return reject(state, '寫入遭門檻拒絕', '生產者',
      `目前只有 ${state.isr.length} 個 ISR，未達 minISR=${state.minISR}。此模型在追加前拒絕；仍有 leader 不代表可以可靠寫入。`,
      ['producer', `broker-${state.leader}`]);
  }
  const next = structuredClone(state);
  const offset = state.replicas[state.leader].records.length;
  const record = { offset, value: `合成訊息 ${offset + 1}` };
  for (const id of state.isr) next.replicas[id].records.push({ ...record });
  next.highWatermark = offset + 1;
  return outcome(state, next, {
    title: `offset ${offset} 寫入成功`, actor: '生產者與 ISR', level: 'success',
    reason: `acks=all 等待當下全部 ${state.isr.length} 個 ISR；minISR=${state.minISR} 是門檻。這一步完成複製後才提高可讀邊界。`,
    focus: ['producer', ...state.isr.map((id) => `broker-${id}`)],
    links: ['produce', ...state.isr.filter((id) => id !== state.leader).map((id) => `replicate-${id}`)],
  }, [...state.isr.map((id) => `replicas.${id}.records.length`), 'highWatermark']);
}

function stopReplica(state, id) {
  const name = `Broker ${id.toUpperCase()}`;
  if (!state.replicas[id].online) {
    return reject(state, `${name} 已停止`, name, '副本已離線，不能重複停止。', [`broker-${id}`]);
  }
  const next = structuredClone(state);
  next.replicas[id].online = false;
  next.isr = next.isr.filter((replica) => replica !== id);
  return outcome(state, next, {
    title: `${name} 停止`, actor: name, level: 'warning',
    reason: '此步合併停止、故障偵測與 ISR 移除；已複製的紀錄保留。是否仍可寫入由剩餘 ISR 決定。',
    focus: [`broker-${id}`, 'producer'], links: [],
  }, [`replicas.${id}.online`, 'isr']);
}

function startReplica(state, id) {
  const name = `Broker ${id.toUpperCase()}`;
  if (state.replicas[id].online) {
    return reject(state, `${name} 已啟動`, name, '副本已在線；若尚未加入 ISR，請執行追上。', [`broker-${id}`]);
  }
  const next = structuredClone(state);
  next.replicas[id].online = true;
  return outcome(state, next, {
    title: `${name} 啟動，仍在 ISR 外`, actor: name,
    reason: '程序恢復不代表同步完成；本模型須另做追上與確認，才能重新加入 ISR。',
    focus: [`broker-${id}`],
  }, [`replicas.${id}.online`]);
}

function catchUpReplica(state, id) {
  const name = `Broker ${id.toUpperCase()}`;
  if (!state.replicas[id].online) {
    return reject(state, `${name} 無法追上`, name, '請先啟動副本，再向 leader 複製紀錄。', [`broker-${id}`]);
  }
  if (state.isr.includes(id)) {
    return reject(state, `${name} 已在 ISR`, name, '副本已同步，不需要重複加入 ISR。', [`broker-${id}`]);
  }
  const next = structuredClone(state);
  next.replicas[id].records = structuredClone(state.replicas[state.leader].records);
  next.isr = BROKERS.filter((replica) => state.isr.includes(replica) || replica === id);
  return outcome(state, next, {
    title: `${name} 追上並加入 ISR`, actor: name, level: 'success',
    reason: '先複製 leader 目前的完整紀錄，再確認同步並加入 ISR。接下來的 acks=all 寫入也必須包含此副本。',
    focus: [`broker-${state.leader}`, `broker-${id}`, 'producer'], links: [`replicate-${id}`],
  }, [`replicas.${id}.records.length`, 'isr']);
}

function poll(state) {
  if (!state.consumer.online) {
    return reject(state, '無法拉取訊息', '消費者', '消費者已停止，請先重新啟動。', ['consumer']);
  }
  if (state.consumer.inFlight !== null) {
    return reject(state, '已有在途訊息', '消費者', '此模型一次處理一筆；請完成處理並提交，或注入故障觀察重投。', ['consumer']);
  }
  if (state.consumer.position >= state.highWatermark) {
    return reject(state, '尚無下一筆可讀紀錄', '消費者',
      `下一位置 ${state.consumer.position} 已到可讀邊界 ${state.highWatermark}；可以先產生新訊息。`,
      ['consumer', `broker-${state.leader}`]);
  }
  const next = structuredClone(state);
  const record = state.replicas[state.leader].records[state.consumer.position];
  next.consumer.inFlight = { ...record, processed: false };
  next.consumer.position = record.offset + 1;
  return outcome(state, next, {
    title: `拉取 offset ${record.offset}`, actor: '消費者',
    reason: 'poll 推進程序內的下一位置，尚未執行業務，也沒有提交群組 offset。讀取不會刪除 Kafka 紀錄。',
    focus: ['consumer', `broker-${state.leader}`], links: ['poll'],
  }, ['consumer.position', 'consumer.inFlight']);
}

function processRecord(state) {
  const pending = state.consumer.inFlight;
  if (!state.consumer.online || pending === null) {
    return reject(state, '無法執行業務處理', '消費者', '消費者須在線且已拉取一筆訊息，才能處理。', ['consumer', 'effects']);
  }
  if (pending.processed) {
    return reject(state, '這筆在途訊息已處理', '消費者', '請提交 offset，或在提交前注入故障觀察重新拉取。', ['consumer', 'effects']);
  }
  const next = structuredClone(state);
  next.consumer.inFlight.processed = true;
  next.externalEffects.push({
    sequence: next.externalEffects.length + 1, offset: pending.offset, value: pending.value,
  });
  const count = next.externalEffects.filter((effect) => effect.offset === pending.offset).length;
  return outcome(state, next, {
    title: `offset ${pending.offset} 已執行 ${count} 次`, actor: '模擬業務資料',
    level: count > 1 ? 'warning' : 'success',
    reason: count > 1
      ? '先前的業務效果跨故障保留；因 offset 尚未提交，同一筆又被處理。此模型沒有跨系統交易或業務去重。'
      : '業務效果已保存，但群組 offset 尚未提交。消費者停止不會撤銷這個獨立的業務效果。',
    focus: ['consumer', 'effects', 'group-offset'], links: ['process'],
  }, ['consumer.inFlight.processed', 'externalEffects.length']);
}

function commitOffset(state) {
  const pending = state.consumer.inFlight;
  if (!state.consumer.online || pending === null || !pending.processed) {
    return reject(state, '尚不可提交 offset', '消費者',
      '此教學流程只允許在線且完成業務處理後提交，避免 offset 超前；這不是 Kafka API 自動替應用做的檢查。',
      ['consumer', 'group-offset']);
  }
  const next = structuredClone(state);
  next.committedOffset = pending.offset + 1;
  next.consumer.inFlight = null;
  return outcome(state, next, {
    title: `提交下一位置 ${next.committedOffset}`, actor: '群組 offset 儲存', level: 'success',
    reason: `處理的是 offset ${pending.offset}，提交的是下一位置 ${next.committedOffset}。重啟會從這個位置恢復；業務效果保持不變。`,
    focus: ['consumer', 'group-offset'], links: ['commit'],
  }, ['committedOffset', 'consumer.inFlight']);
}

function crashConsumer(state) {
  if (!state.consumer.online) {
    return reject(state, '消費者已停止', '消費者', '請先重新啟動，才能再次注入故障。', ['consumer']);
  }
  const next = structuredClone(state);
  next.consumer = { online: false, position: null, inFlight: null };
  return outcome(state, next, {
    title: '消費者故障，暫存狀態消失', actor: '消費者', level: 'warning',
    reason: '程序內的位置與在途訊息消失；群組已提交 offset 和模擬業務效果都保留。未提交的處理進度可能重投。',
    focus: ['consumer', 'group-offset', 'effects'],
  }, ['consumer.online', 'consumer.position', 'consumer.inFlight']);
}

function restartConsumer(state) {
  if (state.consumer.online) {
    return reject(state, '消費者仍在線', '消費者', '先注入故障，再觀察從已提交位置恢復。', ['consumer']);
  }
  const next = structuredClone(state);
  next.consumer = { online: true, position: state.committedOffset, inFlight: null };
  return outcome(state, next, {
    title: `消費者從位置 ${state.committedOffset} 恢復`, actor: '消費者', level: 'success',
    reason: '重新啟動讀取群組已提交 offset，不讀取外部業務效果推算進度；兩者沒有自動綁成同一筆交易。',
    focus: ['consumer', 'group-offset'], links: ['restore'],
  }, ['consumer.online', 'consumer.position']);
}

function replicaNode(state, id, x, y) {
  const replica = state.replicas[id];
  const inISR = state.isr.includes(id);
  return {
    id: `broker-${id}`, label: `Broker ${id.toUpperCase()}`,
    role: id === state.leader ? '分割區 leader' : '分割區 follower',
    status: !replica.online ? 'offline' : !inISR || (id === state.leader && !writeAllowed(state)) ? 'warning' : 'healthy',
    x, y,
    details: [
      { label: '程序', value: replica.online ? '在線' : '已停止' },
      { label: 'ISR', value: inISR ? '成員' : '不在集合內' },
      { label: '紀錄數', value: replica.records.length },
      { label: '落後筆數', value: state.replicas[state.leader].records.length - replica.records.length },
    ],
    explanation: id === state.leader
      ? 'A 固定為本分割區 leader；接收寫入並在本步完成所有當前 ISR 的複製。ISR 不足只拒絕新寫入，不撤回已可讀的紀錄。'
      : '副本停止後保留已複製紀錄。重新啟動與追上是兩個動作；追上並確認後才重新加入 ISR。偵測延遲未建模。',
  };
}

export const kafka = {
  id: 'kafka', title: 'Kafka', subtitle: 'ISR 寫入門檻與 offset 重投', accent: '#d99342',
  description: '觀察單一分割區的三個副本，以及業務處理與 offset 提交分開後的故障邊界。',
  initialState() {
    return {
      leader: 'a', minISR: 2, isr: ['a', 'b', 'c'],
      replicas: {
        a: { online: true, records: [] },
        b: { online: true, records: [] },
        c: { online: true, records: [] },
      },
      highWatermark: 0,
      consumer: { online: true, position: 0, inFlight: null },
      committedOffset: 0, externalEffects: [],
    };
  },
  actions: [
    { id: 'produce', label: '產生一筆訊息', description: '檢查 minISR，成功時複製到全部當前 ISR。', kind: 'primary' },
    { id: 'poll', label: '拉取下一筆', description: '推進程序位置，不提交 offset。', kind: 'normal' },
    { id: 'process', label: '完成業務處理', description: '記下獨立的業務效果，仍不提交 offset。', kind: 'primary' },
    { id: 'commit-offset', label: '提交 offset', description: '保存已處理紀錄之後的下一位置。', kind: 'normal' },
    { id: 'stop-b', label: '停止 Broker B', description: '合併模擬停止、偵測與 ISR 移除。', kind: 'fault' },
    { id: 'start-b', label: '啟動 Broker B', description: '程序恢復，仍須追上才能加入 ISR。', kind: 'recovery' },
    { id: 'catch-up-b', label: 'B 追上並加入 ISR', description: '複製 leader 紀錄後確認同步。', kind: 'recovery' },
    { id: 'stop-c', label: '停止 Broker C', description: '合併模擬停止、偵測與 ISR 移除。', kind: 'fault' },
    { id: 'start-c', label: '啟動 Broker C', description: '程序恢復，仍須追上才能加入 ISR。', kind: 'recovery' },
    { id: 'catch-up-c', label: 'C 追上並加入 ISR', description: '複製 leader 紀錄後確認同步。', kind: 'recovery' },
    { id: 'crash-consumer', label: '消費者故障', description: '清除程序暫存；保留 offset 與業務效果。', kind: 'fault' },
    { id: 'restart-consumer', label: '重啟消費者', description: '從已提交 offset 恢復下一位置。', kind: 'recovery' },
  ],
  transition(state, actionId) {
    switch (actionId) {
      case 'produce': return produce(state);
      case 'stop-b': return stopReplica(state, 'b');
      case 'start-b': return startReplica(state, 'b');
      case 'catch-up-b': return catchUpReplica(state, 'b');
      case 'stop-c': return stopReplica(state, 'c');
      case 'start-c': return startReplica(state, 'c');
      case 'catch-up-c': return catchUpReplica(state, 'c');
      case 'poll': return poll(state);
      case 'process': return processRecord(state);
      case 'commit-offset': return commitOffset(state);
      case 'crash-consumer': return crashConsumer(state);
      case 'restart-consumer': return restartConsumer(state);
      default: throw new Error(`未知 Kafka 操作：${String(actionId)}`);
    }
  },
  view(state) {
    const uniqueOffsets = new Set(state.externalEffects.map((effect) => effect.offset)).size;
    const duplicates = state.externalEffects.length - uniqueOffsets;
    const pending = state.consumer.inFlight;
    const lastEffect = state.externalEffects.at(-1);
    return {
      summary: `${state.isr.length} 個 ISR，${writeAllowed(state) ? '允許可靠寫入' : '未達寫入門檻'}。群組下一位置為 ${state.committedOffset}；業務已執行 ${state.externalEffects.length} 次，其中 ${duplicates} 次為重複效果。`,
      metrics: [
        { label: 'ISR 副本', value: `${state.isr.length} / 3` },
        { label: '可讀邊界', value: state.highWatermark },
        { label: '已提交 offset', value: state.committedOffset },
        { label: '業務執行次數', value: state.externalEffects.length },
        { label: '重複效果', value: duplicates },
      ],
      nodes: [
        {
          id: 'producer', label: '生產者', role: '合成訊息來源', status: writeAllowed(state) ? 'healthy' : 'warning', x: 30, y: 40,
          details: [
            { label: 'acks', value: 'all' }, { label: 'minISR', value: state.minISR },
            { label: '寫入', value: writeAllowed(state) ? '允許' : '遭門檻拒絕' },
            { label: '已接受', value: state.replicas[state.leader].records.length },
          ],
          explanation: 'minISR 是允許寫入的下限；acks=all 仍等待所有當前 ISR。成功動作在同一步完成複製，不代表真實網路沒有等待。',
        },
        replicaNode(state, 'a', 290, 40),
        replicaNode(state, 'b', 160, 350),
        replicaNode(state, 'c', 420, 350),
        {
          id: 'consumer', label: '消費者', role: '程序內處理進度',
          status: !state.consumer.online ? 'offline' : pending ? 'busy' : 'healthy', x: 550, y: 40,
          details: [
            { label: '程序', value: state.consumer.online ? '在線' : '已停止' },
            { label: '下一位置', value: state.consumer.position === null ? '暫存已失去' : state.consumer.position },
            { label: '在途 offset', value: pending ? pending.offset : '無' },
            { label: '處理', value: pending ? pending.processed ? '完成，尚未提交' : '等待執行' : '無在途紀錄' },
          ],
          explanation: 'poll、業務處理、offset 提交是三個動作。程序位置會在故障時消失；重啟從群組已提交 offset 恢復。',
        },
        {
          id: 'effects', label: '業務效果', role: '模擬外部資料', status: duplicates ? 'warning' : 'healthy', x: 810, y: 40,
          details: [
            { label: '總執行', value: state.externalEffects.length }, { label: '不同 offset', value: uniqueOffsets },
            { label: '重複效果', value: duplicates }, { label: '最近 offset', value: lastEffect ? lastEffect.offset : '無' },
          ],
          explanation: '此處只用紀錄代表外部業務效果，不連接真資料庫。消費者故障不撤銷效果；offset 重投可能令同一業務再執行一次。',
        },
        {
          id: 'group-offset', label: '群組 offset', role: '持續保存的下一位置', status: 'healthy', x: 740, y: 350,
          details: [
            { label: '已提交', value: state.committedOffset }, { label: '提交方式', value: '處理後手動提交' },
            { label: '故障時', value: '保留' }, { label: '儲存模型', value: '固定可用' },
          ],
          explanation: '這是邏輯狀態，不代表額外一台 broker。模型把 offset 儲存視為可用，省略群組協調器與 __consumer_offsets 的複寫。',
        },
      ],
      edges: [
        { id: 'produce', from: 'producer', to: 'broker-a', label: '送出訊息' },
        { id: 'replicate-b', from: 'broker-a', to: 'broker-b', label: '紀錄複製' },
        { id: 'replicate-c', from: 'broker-a', to: 'broker-c', label: '紀錄複製' },
        { id: 'poll', from: 'consumer', to: 'broker-a', label: '拉取紀錄' },
        { id: 'process', from: 'consumer', to: 'effects', label: '業務處理' },
        { id: 'commit', from: 'consumer', to: 'group-offset', label: '提交位置' },
        { id: 'restore', from: 'group-offset', to: 'consumer', label: '重啟恢復' },
      ],
    };
  },
  scenarios: [
    {
      id: 'isr-gate', title: '有 leader，為什麼仍不能寫入？',
      description: '逐步停止兩個副本，再分開啟動與追上，觀察 minISR 門檻。',
      question: '剩一個 ISR 時，acks=all 會因為 leader 還活著就成功嗎？啟動副本足夠嗎？',
      answer: 'minISR=2 不允許只剩一個 ISR 時寫入。啟動後須追上並重新加入 ISR；寫入成功仍需複製到全部當前 ISR。',
      steps: [
        { action: 'produce', caption: '三個 ISR 都收到 offset 0；minISR=2 並非只等兩個。' },
        { action: 'stop-c', caption: 'C 停止並退出 ISR，剩 A、B。' },
        { action: 'produce', caption: '兩個 ISR 滿足門檻；C 不會收到 offset 1。' },
        { action: 'stop-b', caption: 'B 停止後只剩 leader A。' },
        { action: 'produce', caption: '寫入被拒絕，可讀邊界沒有增加。' },
        { action: 'start-b', caption: 'B 程序恢復，仍不在 ISR。' },
        { action: 'produce', caption: '僅啟動仍不夠，寫入依然被拒絕。' },
        { action: 'catch-up-b', caption: 'B 追上 leader 的紀錄，完成加入 ISR。' },
        { action: 'produce', caption: 'A、B 都收到 offset 2，寫入恢復。' },
      ],
    },
    {
      id: 'offset-replay', title: '處理完成，為什麼又執行一次？',
      description: '在業務效果已保存、offset 尚未提交時停止消費者。',
      question: '重啟時會根據已執行的業務效果跳過訊息，還是根據已提交 offset？',
      answer: '恢復依據是已提交 offset。外部效果保留，未提交的紀錄仍會重新拉取，因而出現兩次業務效果。',
      steps: [
        { action: 'produce', caption: '準備 offset 0。' },
        { action: 'poll', caption: '程序下一位置變成 1，群組已提交位置仍是 0。' },
        { action: 'process', caption: '業務效果保存一次，尚未提交。' },
        { action: 'crash-consumer', caption: '暫存進度消失，業務效果與已提交 offset 保留。' },
        { action: 'restart-consumer', caption: '從群組的已提交位置 0 恢復。' },
        { action: 'poll', caption: '再次拉取同一個 offset 0。' },
        { action: 'process', caption: '業務效果變成兩次；這次重投沒有自動去重。' },
        { action: 'commit-offset', caption: '現在提交下一位置 1，故障後不再重投 offset 0。' },
      ],
    },
  ],
  assumptions: [
    '單一分割區、RF=3、acks=all、min.insync.replicas=2；leader 固定為 A。',
    'ELR 與 unclean leader election 關閉。成功寫入在單一步驟複製到全部當前 ISR。',
    '停止副本保留已複製紀錄；故障偵測與 ISR 移除合併為一步，啟動與追上分開。',
    '單一消費者、同一群組、初始 offset=0；一次一筆在途訊息，完成處理後才允許手動提交。',
    '群組 offset 儲存固定可用；業務效果是獨立保存的合成紀錄，跨消費者故障保留。',
  ],
  limitations: [
    '這是純瀏覽器教學子集，不執行真 Kafka，也不模擬效能、真實網路時間或磁碟持久性。',
    'leader 選舉、KRaft、ELR、群組協調與 __consumer_offsets 複寫未建模；不可套用為完整故障恢復規則。',
    '僅展示追加前的 minISR 拒絕；未模擬追加後失敗、逾時或重試，因此真實寫入錯誤不一定代表未寫入。',
    '不含 retention、compaction、rebalance、Kafka transactions 或外部系統的 exactly-once 保證。',
  ],
  sources: [
    { title: 'Kafka 官方：min.insync.replicas', url: 'https://kafka.apache.org/42/configuration/topic-configs/#min.insync.replicas' },
    { title: 'Kafka 官方：acks', url: 'https://kafka.apache.org/42/configuration/producer-configs/#acks' },
    { title: 'Kafka 官方：消費位置與手動提交', url: 'https://kafka.apache.org/42/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html' },
    { title: 'Kafka 官方：ELR 的適用邊界', url: 'https://kafka.apache.org/42/operations/eligible-leader-replicas/' },
  ],
};
