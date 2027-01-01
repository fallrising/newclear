const CACHE_KEY = 'demo:item';
const TTL_SECONDS = 5;
const ACTION_IDS = ['read', 'write-db', 'invalidate', 'advance-time'];
const COUNTERS = ['reads', 'hits', 'misses', 'staleReads', 'dbReads'];

function hasFields(value, fields) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === fields.length
    && fields.every((field) => Object.hasOwn(value, field));
}

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function isVersioned(value) {
  return value !== null && typeof value === 'object'
    && isCount(value.version) && value.version > 0
    && value.value === 'v' + value.version;
}

function assertState(state) {
  const valid = hasFields(state, ['now', 'db', 'cache', 'lastRead', 'stats'])
    && isCount(state.now)
    && hasFields(state.db, ['value', 'version']) && isVersioned(state.db)
    && (state.cache === null || (hasFields(state.cache, ['value', 'version', 'expiresAt'])
      && isVersioned(state.cache) && isCount(state.cache.expiresAt)))
    && hasFields(state.stats, COUNTERS) && COUNTERS.every((key) => isCount(state.stats[key]))
    && (state.lastRead === null || (hasFields(state.lastRead, ['value', 'version', 'source', 'outcome', 'at'])
      && isVersioned(state.lastRead) && isCount(state.lastRead.at)
      && state.lastRead.at <= state.now
      && ['cache', 'db'].includes(state.lastRead.source)
      && ['hit', 'stale', 'miss'].includes(state.lastRead.outcome)));
  if (!valid) throw new Error('Redis 模型狀態無效；請使用 initialState 或 transition 的完整結果。');
}

function hasLiveCache(state) {
  return state.cache !== null && state.now < state.cache.expiresAt;
}

function ttl(state) {
  return hasLiveCache(state) ? state.cache.expiresAt - state.now : -2;
}

function result(before, state, event) {
  const changes = [];
  const record = (field, oldValue, newValue) => {
    if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
      changes.push({ field, before: structuredClone(oldValue), after: structuredClone(newValue) });
    }
  };
  record('now', before.now, state.now);
  record('db.value', before.db.value, state.db.value);
  record('db.version', before.db.version, state.db.version);
  record('cache', before.cache, state.cache);
  record('lastRead', before.lastRead, state.lastRead);
  for (const counter of COUNTERS) record('stats.' + counter, before.stats[counter], state.stats[counter]);
  return { state, event: { ...event, changes } };
}

function read(state) {
  const next = structuredClone(state);
  const hit = hasLiveCache(state);
  const stale = hit && state.cache.version !== state.db.version;
  next.stats.reads += 1;
  if (hit) {
    next.stats.hits += 1;
    if (stale) next.stats.staleReads += 1;
  } else {
    next.stats.misses += 1;
    next.stats.dbReads += 1;
    next.cache = { ...state.db, expiresAt: state.now + TTL_SECONDS };
  }
  next.lastRead = {
    value: next.cache.value,
    version: next.cache.version,
    source: hit ? 'cache' : 'db',
    outcome: stale ? 'stale' : hit ? 'hit' : 'miss',
    at: state.now,
  };
  return result(state, next, {
    title: stale ? '命中快取，卻讀到舊版本' : hit ? '命中快取，TTL 沒有續期' : '快取未命中，應用查 DB 並回填',
    actor: '應用程式',
    reason: stale
      ? 'Redis 回傳有效期內的 ' + next.cache.value + '，DB 已是 ' + state.db.value
        + '。命中時不查 DB；過時標示來自教學視角的版本對照，不是 GET 自動驗證。'
      : hit
        ? 'GET 回傳 ' + next.cache.value + '；沒有查詢 DB，到期時間仍是 t=' + next.cache.expiresAt
          + ' 秒。一般讀取不延長 TTL。'
        : 'GET 沒有可讀鍵，應用讀取 DB 的 ' + state.db.value + '，再以 SET EX 5 回填。新到期時間是 t='
          + next.cache.expiresAt + ' 秒；這一整段在模型中視為一次依序完成的操作。',
    level: stale ? 'warning' : 'success',
    focus: hit ? ['app', 'cache'] : ['app', 'cache', 'db'],
    links: hit ? ['app-cache'] : ['app-cache', 'app-db'],
  });
}

function transition(state, actionId) {
  if (!ACTION_IDS.includes(actionId)) throw new Error('未知 Redis 操作：' + String(actionId));
  assertState(state);
  if (actionId === 'read') return read(state);
  const next = structuredClone(state);

  if (actionId === 'write-db') {
    next.db.version += 1;
    next.db.value = 'v' + next.db.version;
    return result(state, next, {
      title: 'DB 已更新，快取保持原樣',
      actor: '資料庫',
      reason: '合成資料由 ' + state.db.value + ' 更新為 ' + next.db.value
        + '。這次只寫 DB；cache-aside 的失效由應用負責，Redis 不會自動同步。',
      level: hasLiveCache(next) ? 'warning' : 'info',
      focus: ['db', 'cache'],
      links: ['app-db'],
    });
  }

  if (actionId === 'invalidate') {
    if (!hasLiveCache(state)) {
      return result(state, next, {
        title: '目前沒有可刪除的快取',
        actor: '應用程式',
        reason: '鍵不存在或已邏輯到期，DEL 等同回傳 0。模型保持原狀；可以先讀取資料建立快取。',
        level: 'warning',
        focus: ['app', 'cache'],
        links: ['app-cache'],
      });
    }
    next.cache = null;
    return result(state, next, {
      title: 'DEL 使快取失效',
      actor: '應用程式',
      reason: '只移除 Redis 的快取鍵，DB 仍是 ' + state.db.value
        + '。下一次讀取必須 miss，再由應用取得 DB 值並回填。',
      level: 'success',
      focus: ['app', 'cache'],
      links: ['app-cache'],
    });
  }

  next.now += 1;
  const expired = next.cache !== null && next.now >= next.cache.expiresAt;
  if (expired) next.cache = null;
  return result(state, next, {
    title: expired ? '到達期限，快取邏輯失效' : '模型時鐘推進 1 秒',
    actor: '邏輯時鐘',
    reason: expired
      ? '時間到達 t=' + next.now + ' 秒，已達快取到期時間；下一次讀取不能命中。這是邏輯可讀性，不代表實體記憶體在此刻精確釋放。'
      : '時間由 t=' + state.now + ' 推進到 t=' + next.now + ' 秒。'
        + (hasLiveCache(next) ? '快取剩餘 ' + ttl(next) + ' 秒。' : '目前沒有可讀快取。')
        + '播放速度與其他操作都不會自行推進時間。',
    level: 'info',
    focus: ['cache'],
    links: [],
  });
}

function view(state) {
  assertState(state);
  const live = hasLiveCache(state);
  const stale = live && state.cache.version !== state.db.version;
  const remaining = ttl(state);
  const last = state.lastRead;
  const outcome = last === null ? '尚未讀取' : ({ hit: '命中', stale: '命中舊版本', miss: '未命中／已回填' })[last.outcome];
  return {
    summary: !live
      ? 'Redis 沒有可讀快取；下一次讀取會查 DB 的 ' + state.db.value + '，再以 5 秒 TTL 回填。'
      : stale
        ? 'Redis 仍保存 ' + state.cache.value + '，DB 已是 ' + state.db.value + '；TTL 還有 ' + remaining + ' 秒，下一次 GET 仍會命中舊資料。'
        : '快取與 DB 同為 ' + state.db.value + '；TTL 還有 ' + remaining + ' 秒，命中不會延長期限。',
    metrics: [
      { label: '邏輯時間', value: 't=' + state.now + ' 秒' },
      { label: '讀取次數', value: state.stats.reads },
      { label: '快取命中', value: state.stats.hits },
      { label: '命中舊版本', value: state.stats.staleReads },
      { label: 'DB 查詢', value: state.stats.dbReads },
    ],
    nodes: [
      {
        id: 'app', label: '應用程式', role: 'cache-aside 讀取者', status: last?.outcome === 'stale' ? 'warning' : 'healthy',
        x: 60, y: 220,
        details: [
          { label: '上次結果', value: outcome },
          { label: '上次值', value: last?.value ?? '尚無' },
          { label: '資料來源', value: last === null ? '尚無' : last.source === 'cache' ? 'Redis' : 'DB' },
          { label: '未命中次數', value: state.stats.misses },
          { label: '上次讀取時間', value: last === null ? '尚無' : 't=' + last.at + ' 秒' },
        ],
        explanation: '先 GET Redis；miss 才查 DB，再 SET EX 5 回填。DB 寫入與快取失效是兩個獨立操作，模型讓你親自觀察少做失效的結果。',
      },
      {
        id: 'cache', label: 'Redis', role: '獨立快取', status: stale ? 'warning' : 'healthy',
        x: 430, y: 70,
        details: [
          { label: '合成鍵', value: CACHE_KEY },
          { label: '可讀值', value: live ? state.cache.value : '鍵不存在' },
          { label: 'TTL', value: live ? remaining + ' 秒' : '-2（鍵不存在）' },
          { label: '到期時間', value: live ? 't=' + state.cache.expiresAt + ' 秒' : '無' },
          { label: '教學版本對照', value: !live ? '無快取' : stale ? '落後 DB' : '與 DB 相同' },
        ],
        explanation: 'TTL 內可命中，不保證值是最新。一般 GET 不更新期限；到期鍵不可讀。版本對照只是教學觀測，Redis 不會因此額外查詢 DB。',
      },
      {
        id: 'db', label: '資料庫', role: '權威資料來源', status: 'healthy',
        x: 790, y: 220,
        details: [
          { label: '合成鍵', value: CACHE_KEY },
          { label: '目前值', value: state.db.value },
          { label: '版本', value: state.db.version },
          { label: '讀取次數', value: state.stats.dbReads },
        ],
        explanation: '只保存合成資料，每次寫入升一個版本。它不會主動通知 Redis；快取 miss 時由應用程式來查詢，快取命中時不會被讀取。',
      },
    ],
    edges: [
      { id: 'app-cache', from: 'app', to: 'cache', label: 'GET／SET EX 5／DEL' },
      { id: 'app-db', from: 'app', to: 'db', label: '查詢／更新' },
    ],
  };
}

export const redis = {
  id: 'redis',
  title: 'Redis',
  subtitle: '命中，不等於資料最新',
  description: '用單鍵 cache-aside 對照 DB 與快取版本，觀察過時命中、主動失效，以及一般讀取不會續期的 TTL。',
  accent: '#cf6255',
  initialState() {
    return {
      now: 0,
      db: { value: 'v1', version: 1 },
      cache: null,
      lastRead: null,
      stats: { reads: 0, hits: 0, misses: 0, staleReads: 0, dbReads: 0 },
    };
  },
  actions: [
    { id: 'read', label: '讀取資料', description: '先查 Redis；miss 才讀 DB，並以 5 秒 TTL 回填。', kind: 'primary' },
    { id: 'write-db', label: '只更新 DB', description: '將合成資料升一個版本，刻意不使快取失效。', kind: 'fault' },
    { id: 'invalidate', label: '使快取失效', description: 'DEL 移除可讀快取，讓下一次讀取重新查 DB。', kind: 'recovery' },
    { id: 'advance-time', label: '推進 1 秒', description: '只推進模型時鐘；播放速度不影響 TTL。', kind: 'normal' },
  ],
  transition,
  view,
  scenarios: [
    {
      id: 'stale-invalidation', title: '為何命中了舊資料？',
      description: 'DB 更新後先觀察過時命中，再以失效與回填取得新版本。',
      question: 'DB 已改成 v2，但 Redis 的 TTL 還沒到期；下一次讀取會得到哪個版本？',
      answer: '先得到快取 v1。cache-aside 不會自動同步 DB 寫入；DEL 後下一次 miss 才讀到 v2 並回填。有效的 TTL 不能保證資料最新。',
      steps: [
        { action: 'read', caption: '第一次 miss，應用讀取 DB v1，並建立 5 秒快取。' },
        { action: 'write-db', caption: '只把 DB 改成 v2，留意 Redis 仍是 v1。' },
        { action: 'read', caption: '命中 v1；沒有查 DB，也沒有延長 TTL。' },
        { action: 'invalidate', caption: '應用 DEL 快取鍵，DB 的 v2 保持不變。' },
        { action: 'read', caption: '再次 miss，這次從 DB 取得 v2 並回填。' },
        { action: 'read', caption: '現在命中 v2；確認 DB 查詢次數沒有增加。' },
      ],
    },
    {
      id: 'ttl-boundary', title: '多讀幾次，TTL 會續期嗎？',
      description: '在 t=4 命中，再走到 t=5 的到期邊界，觀察下一次必須 miss。',
      question: '快取還剩 1 秒時執行 GET，會把到期時間從 t=5 延到 t=9 嗎？',
      answer: '不會。一般 GET 保留原到期時間；t=5 時原鍵已失效，下一次 miss 回填後，新期限才是 t=10。',
      steps: [
        { action: 'read', caption: 't=0 回填 v1；固定到期時間為 t=5。' },
        { action: 'advance-time', caption: 't=1：TTL 剩 4 秒。' },
        { action: 'advance-time', caption: 't=2：TTL 剩 3 秒。' },
        { action: 'advance-time', caption: 't=3：TTL 剩 2 秒。' },
        { action: 'advance-time', caption: 't=4：TTL 剩 1 秒，鍵仍可讀。' },
        { action: 'read', caption: 'GET 命中；期限仍是 t=5，時間也不會自行前進。' },
        { action: 'advance-time', caption: 't=5：正好到期，原快取已不可讀。' },
        { action: 'read', caption: '必須 miss 並查 DB；回填後的新期限為 t=10。' },
      ],
    },
  ],
  assumptions: [
    '只有合成鍵 demo:item；DB 初始值 v1、版本 1，每次更新升一版。',
    '讀取依序執行；一次 read 將 GET、miss 時的 DB 查詢與 SET EX 5 合併為一個完成的操作。',
    '每次回填 TTL 為 5 個邏輯秒，只有「推進 1 秒」改變時間；一般 GET 不續期。',
    '模型在 now >= expiresAt 時使鍵邏輯失效；無可讀鍵時 TTL 顯示 -2，不提供無期限的鍵。',
    '過時標示由教學視角比較版本；快取命中不會額外讀取 DB。',
  ],
  limitations: [
    '不執行真正 Redis 或 DB，也不提供效能、延遲與記憶體用量預估。',
    '不模擬並行回填競態、cache stampede、單飛鎖或分散式失效。',
    '不模擬 Cluster、複寫、故障切換、持久化及 maxmemory 淘汰。',
    'TTL 只表示邏輯可讀性，沒有模擬主動／被動過期掃描與實體記憶體釋放排程。',
  ],
  sources: [
    { title: 'Redis 官方：cache-aside 的讀取與失效', url: 'https://redis.io/docs/latest/develop/use-cases/cache-aside/' },
    { title: 'Redis 官方：EXPIRE 與過期機制', url: 'https://redis.io/docs/latest/commands/expire/' },
    { title: 'Redis 官方：TTL 回傳值', url: 'https://redis.io/docs/latest/commands/ttl/' },
  ],
};
