import { kafka } from './adapters/kafka.js';
import { redis } from './adapters/redis.js';
import { mysql } from './adapters/mysql.js';

export const adapters = [kafka, redis, mysql];

export function resolveRoute(hash) {
  if (hash === '' || hash === '#') {
    return { adapter: adapters[0], scenario: adapters[0].scenarios[0] };
  }
  const parts = hash.replace(/^#/, '').split('/');
  if (parts.length !== 2) throw new Error('找不到這個實驗連結，請從左側重新選擇情境。');
  const adapter = adapters.find((item) => item.id === parts[0]);
  const scenario = adapter?.scenarios.find((item) => item.id === parts[1]);
  if (!adapter || !scenario) throw new Error('找不到這個中間件或情境，請從左側重新選擇。');
  return { adapter, scenario };
}
