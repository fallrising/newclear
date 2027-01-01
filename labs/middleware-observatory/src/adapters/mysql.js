const TX_IDS = ['T1', 'T2'];
const DELTAS = { T1: -10, T2: -20 };
const STATUS_LABELS = {
  idle: '尚未開始', active: '交易進行中', waiting: '等待列鎖',
  committed: '已提交', rolledback: '已回滾',
};

const ACTION_DEFINITIONS = TX_IDS.flatMap((tx) => {
  const suffix = tx.toLowerCase();
  return [
    { id: `begin-${suffix}`, label: `${tx} 開始交易`, description: '明確開始一個新的交易。', kind: 'normal', tx, op: 'begin' },
    { id: `update-${suffix}`, label: `${tx} 更新 ${DELTAS[tx]}`, description: `UPDATE counter SET value = value ${DELTAS[tx]} WHERE id = 1`, kind: 'primary', tx, op: 'update' },
    { id: `read-${suffix}`, label: `${tx} 普通讀取`, description: 'SELECT value FROM counter WHERE id = 1；不取得列鎖。', kind: 'normal', tx, op: 'read' },
    { id: `commit-${suffix}`, label: `${tx} 提交`, description: '公開自己的修改並釋放自己的列鎖。', kind: 'recovery', tx, op: 'commit' },
    { id: `rollback-${suffix}`, label: `${tx} 回滾`, description: '丟棄自己的未提交修改並釋放自己的列鎖。', kind: 'fault', tx, op: 'rollback' },
  ];
});

function initialState() {
  return {
    committedValue: 100,
    lockOwner: null,
    waitingUpdate: null,
    transactions: {
      T1: { status: 'idle', localValue: null, lastRead: null, reads: 0 },
      T2: { status: 'idle', localValue: null, lastRead: null, reads: 0 },
    },
  };
}

function stateChanges(before, after) {
  const changes = [];
  function visit(left, right, path) {
    if (JSON.stringify(left) === JSON.stringify(right)) return;
    if (left !== null && right !== null && typeof left === 'object' && typeof right === 'object') {
      for (const key of Object.keys(left)) visit(left[key], right[key], path ? `${path}.${key}` : key);
    } else {
      changes.push({ field: path, before: left, after: right });
    }
  }
  visit(before, after, '');
  return changes;
}

function refuse(state, tx, reason) {
  return {
    state,
    event: {
      title: `${tx} 暫時不能執行這個操作`, actor: tx, reason,
      level: 'warning', focus: [tx.toLowerCase()], links: [], changes: [],
    },
  };
}

function transition(state, actionId) {
  const action = ACTION_DEFINITIONS.find(({ id }) => id === actionId);
  if (!action) throw new Error(`未知的 MySQL 操作：${String(actionId)}`);
  const { tx, op } = action;
  const current = state.transactions[tx];
  const nodeId = tx.toLowerCase();

  if (current.status === 'waiting') {
    return refuse(state, tx, '這條連線的 UPDATE 尚未返回；須先由持鎖交易提交或回滾。本模型沒有取消等待或 KILL 操作。');
  }
  if (op === 'begin' && current.status === 'active') {
    return refuse(state, tx, '本教學模型要求先明確結束既有交易，再開始新交易；不模擬重複 BEGIN 的隱含提交。');
  }
  if (op !== 'begin' && current.status !== 'active') {
    return refuse(state, tx, '請先開始交易。本模型只接受明確交易內的 SQL，不模擬自動提交模式。');
  }

  const next = structuredClone(state);
  const transaction = next.transactions[tx];
  const event = {
    title: '', actor: tx, reason: '', level: 'info',
    focus: [nodeId], links: [], changes: [],
  };

  if (op === 'begin') {
    transaction.status = 'active';
    transaction.localValue = null;
    transaction.lastRead = null;
    event.title = `${tx} 開始交易`;
    event.reason = 'START TRANSACTION 本身不取得這一列的排他鎖；後續 UPDATE 才會要求鎖。';
  } else if (op === 'read') {
    transaction.lastRead = transaction.localValue ?? next.committedValue;
    transaction.reads += 1;
    event.title = `${tx} 讀到 ${transaction.lastRead}`;
    event.reason = transaction.localValue === null
      ? 'READ COMMITTED 的普通 SELECT 讀取當時已提交的值，不等待另一交易的寫入鎖。'
      : '普通 SELECT 也看得到同一交易先前的修改；這不會讓其他連線看見未提交值。';
    event.focus.push('row');
    event.links.push(`${nodeId}-read`);
  } else if (op === 'update') {
    event.focus.push('lock', 'row');
    event.links.push(`${nodeId}-lock`);
    if (next.lockOwner !== null && next.lockOwner !== tx) {
      transaction.status = 'waiting';
      next.waitingUpdate = { tx, delta: DELTAS[tx] };
      event.title = `${tx} 等待 ${next.lockOwner} 釋放列鎖`;
      event.reason = `保留「value ${DELTAS[tx]}」這條 UPDATE，尚未計算結果；等待者不可修改資料。`;
      event.level = 'warning';
    } else {
      const before = transaction.localValue ?? next.committedValue;
      next.lockOwner = tx;
      transaction.localValue = before + DELTAS[tx];
      event.title = `${tx} 私有值變為 ${transaction.localValue}`;
      event.reason = `${tx} 持有主鍵 id=1 的排他記錄鎖；${before} ${DELTAS[tx]} 的結果尚未提交。`;
      event.links.push('lock-row');
    }
  } else {
    const commits = op === 'commit';
    if (commits && transaction.localValue !== null) next.committedValue = transaction.localValue;
    transaction.localValue = null;
    transaction.status = commits ? 'committed' : 'rolledback';
    event.title = `${tx} ${commits ? '提交' : '回滾'}完成`;
    event.level = 'success';
    event.reason = commits
      ? `已提交值為 ${next.committedValue}；本交易的修改現在可被其他連線讀取。`
      : `丟棄本交易的未提交修改；已提交值維持 ${next.committedValue}。`;
    event.focus.push('row');

    if (next.lockOwner === tx) {
      next.lockOwner = null;
      event.focus.push('lock');
      event.links.push(`${nodeId}-lock`, 'lock-row');
      if (next.waitingUpdate !== null) {
        const waiting = next.waitingUpdate;
        const waiter = next.transactions[waiting.tx];
        next.lockOwner = waiting.tx;
        waiter.status = 'active';
        waiter.localValue = next.committedValue + waiting.delta;
        next.waitingUpdate = null;
        event.focus.push(waiting.tx.toLowerCase());
        event.links.push(`${waiting.tx.toLowerCase()}-lock`);
        event.reason += ` ${waiting.tx} 接著取得鎖，從目前值 ${next.committedValue} 執行原本的 ${waiting.delta} 更新，私有值為 ${waiter.localValue}；仍須另行提交。`;
      }
    }
  }

  event.changes = stateChanges(state, next);
  return { state: next, event };
}

function view(state) {
  const waiting = state.waitingUpdate?.tx ?? '無';
  const txNodes = TX_IDS.map((tx, index) => {
    const value = state.transactions[tx];
    return {
      id: tx.toLowerCase(), label: `連線 ${tx}`, role: '明確交易',
      status: value.status === 'waiting' ? 'warning' : value.status === 'active' ? 'busy' : 'healthy',
      x: 70, y: index === 0 ? 60 : 320,
      details: [
        { label: '狀態', value: STATUS_LABELS[value.status] },
        { label: '私有值', value: value.localValue ?? '無修改' },
        { label: '上次讀取', value: value.lastRead ?? '尚未讀取' },
        { label: '更新量', value: DELTAS[tx] },
      ],
      explanation: `${tx} 在獨立連線執行交易。UPDATE 取得列鎖後才修改私有值；COMMIT 公開修改，ROLLBACK 丟棄修改。等待中的連線不能繼續送出本模型的其他 SQL。`,
    };
  });
  return {
    summary: state.waitingUpdate
      ? `${waiting} 正在等 ${state.lockOwner}；提交或回滾會改變等待者接手後的計算起點。`
      : state.lockOwner
        ? `${state.lockOwner} 持有列鎖；表內已提交值 ${state.committedValue} 與交易私有值分開保存。`
        : `已提交值 ${state.committedValue}，目前沒有持鎖交易；可開始情境或自由交錯操作。`,
    metrics: [
      { label: '已提交值', value: state.committedValue },
      { label: '持鎖交易', value: state.lockOwner ?? '無' },
      { label: '等待交易', value: waiting },
      { label: '隔離層級', value: 'READ COMMITTED' },
    ],
    nodes: [
      ...txNodes,
      {
        id: 'lock', label: '主鍵列鎖', role: 'InnoDB 記錄鎖',
        status: state.waitingUpdate ? 'warning' : state.lockOwner ? 'busy' : 'healthy',
        x: 420, y: 190,
        details: [
          { label: '鍵', value: 'id = 1' },
          { label: '排他持有者', value: state.lockOwner ?? '無' },
          { label: '等待者', value: waiting },
          { label: '待執行更新', value: state.waitingUpdate ? `value ${state.waitingUpdate.delta}` : '無' },
        ],
        explanation: '列鎖是 InnoDB 內部狀態，此處拆開展示。現有主鍵的等值 UPDATE 要求排他記錄鎖；普通 SELECT 在本模型的 READ COMMITTED 下不取得這個鎖。',
      },
      {
        id: 'row', label: 'counter 資料列', role: '已提交資料',
        status: 'healthy', x: 770, y: 190,
        details: [
          { label: '主鍵', value: 'id = 1' },
          { label: '已提交 value', value: state.committedValue },
          { label: '起始 value', value: 100 },
        ],
        explanation: '這張面板只顯示已提交版本。持鎖交易的未提交修改顯示在自己的連線面板；本模型沒有實體資料頁、undo log 或磁碟寫入。',
      },
    ],
    edges: [
      { id: 't1-lock', from: 't1', to: 'lock', label: 'UPDATE −10' },
      { id: 't2-lock', from: 't2', to: 'lock', label: 'UPDATE −20' },
      { id: 'lock-row', from: 'lock', to: 'row', label: '保護主鍵列' },
      { id: 't1-read', from: 't1', to: 'row', label: '普通讀取' },
      { id: 't2-read', from: 't2', to: 'row', label: '普通讀取' },
    ],
  };
}

export const mysql = {
  id: 'mysql', title: 'MySQL', subtitle: '交易、行鎖與可見性',
  description: '同一列被兩個交易更新時，觀察私有修改、等待、提交與回滾的因果。',
  accent: '#437b9a', initialState, transition, view,
  actions: ACTION_DEFINITIONS.map(({ id, label, description, kind }) => ({ id, label, description, kind })),
  scenarios: [
    {
      id: 'commit-handoff', title: '提交後，等待者從哪個值繼續？',
      description: 'T1 減 10，T2 減 20；列鎖使更新依序執行。',
      question: '起始值 100。T1 提交後，T2 最後提交的值會是 80 還是 70？',
      answer: '70。T2 等待時保留的是減 20 的操作，獲鎖後以 T1 已提交的 90 計算；不是預先把舊值 100 算成 80。',
      steps: [
        { action: 'begin-t1', caption: '開始 T1；此時還沒有列鎖。' },
        { action: 'update-t1', caption: 'T1 私有值為 90，已提交值仍為 100。' },
        { action: 'begin-t2', caption: '另一條連線開始 T2。' },
        { action: 'read-t2', caption: '普通讀取不等待 T1 的寫鎖，讀到已提交的 100。' },
        { action: 'update-t2', caption: 'T2 要更新同一列，因此等待 T1。' },
        { action: 'commit-t1', caption: 'T1 提交 90；T2 接著執行減 20，私有值為 70。' },
        { action: 'commit-t2', caption: 'T2 明確提交後，已提交值才成為 70。' },
      ],
    },
    {
      id: 'rollback-handoff', title: '回滾後，等待者還會更新嗎？',
      description: 'T1 取消自己的修改，T2 仍可在獲鎖後繼續。',
      question: 'T1 的 90 被回滾，會連 T2 等待中的更新一起取消嗎？',
      answer: '不會。T1 只丟棄自己的修改，已提交值仍是 100；T2 接手後減 20，最後明確提交 80。',
      steps: [
        { action: 'begin-t1', caption: '開始 T1。' },
        { action: 'update-t1', caption: 'T1 取得鎖，私有值變為 90。' },
        { action: 'begin-t2', caption: '開始 T2。' },
        { action: 'update-t2', caption: 'T2 保留減 20 的操作並等待。' },
        { action: 'rollback-t1', caption: 'T1 丟棄 90 並釋鎖；T2 從 100 計算出私有值 80。' },
        { action: 'commit-t2', caption: 'T2 提交自己的 80。' },
      ],
    },
  ],
  assumptions: [
    'MySQL 8.4、InnoDB、READ COMMITTED；兩條連線各執行明確交易。',
    '只有 counter 的既存主鍵 id=1；更新非索引數值欄位，起始值 100。',
    'T1 每次 UPDATE 減 10，T2 每次 UPDATE 減 20；待執行語句在獲鎖時繼續。',
  ],
  limitations: [
    '這是瀏覽器教學狀態模型，不是 MySQL 服務，也未驗證真 daemon 相容性或效能。',
    '只呈現單列記錄鎖；省略範圍、gap、next-key、表意向鎖、死鎖、逾時與取消等待。',
    '只表達提交可見性及私有修改，不模擬 undo、redo、binlog、磁碟持久性或 crash recovery。',
    '不支援任意 SQL、巢狀交易、自動提交或重複 BEGIN 的隱含提交；已知但越界的操作會明確拒絕。',
    '釋鎖與唯一等待者繼續 UPDATE 合併在同一教學步驟，不表示真實排程沒有延遲。',
  ],
  sources: [
    { title: 'MySQL 8.4：COMMIT 與 ROLLBACK', url: 'https://dev.mysql.com/doc/refman/8.4/en/innodb-autocommit-commit-rollback.html' },
    { title: 'MySQL 8.4：SQL 語句取得的鎖', url: 'https://dev.mysql.com/doc/refman/8.4/en/innodb-locks-set.html' },
    { title: 'MySQL 8.4：一致性非鎖定讀取', url: 'https://dev.mysql.com/doc/refman/8.4/en/innodb-consistent-read.html' },
    { title: 'MySQL 8.4：鎖定讀取', url: 'https://dev.mysql.com/doc/refman/8.4/en/innodb-locking-reads.html' },
  ],
};
