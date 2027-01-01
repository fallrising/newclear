import { readFile } from 'node:fs/promises';

const WEEK = 7 * 24 * 60 * 60 * 1000;
const KEYS = ['publishedAt', 'expiresAt', 'timezone', 'demoDate'];

export function validateConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Configuration must be an object.');
  if (Object.keys(config).some(key => !KEYS.includes(key)) || KEYS.some(key => !Object.hasOwn(config, key))) {
    throw new Error('Configuration requires exactly publishedAt, expiresAt, timezone and demoDate.');
  }
  if (typeof config.timezone !== 'string') throw new Error('timezone must be an IANA timezone.');
  new Intl.DateTimeFormat('en', { timeZone: config.timezone });
  if (config.demoDate !== '2026-12-30') throw new Error('demoDate must match the fixed synthetic data: 2026-12-30.');
  if (config.publishedAt === null && config.expiresAt === null) return { ...config };
  for (const key of ['publishedAt', 'expiresAt']) {
    const value = config[key];
    if (typeof value !== 'string' || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
      throw new Error(`${key} must be a canonical UTC ISO timestamp, or both timestamps must be null.`);
    }
  }
  if (Date.parse(config.expiresAt) - Date.parse(config.publishedAt) !== WEEK) throw new Error('The optional preview window must be exactly seven days.');
  return { ...config };
}

export async function readConfig(filename = 'site-config.json') {
  return validateConfig(JSON.parse(await readFile(filename, 'utf8')));
}

export function options(args, defaults) {
  const result = { ...defaults };
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index]?.replace(/^--/, '');
    if (!args[index]?.startsWith('--') || !Object.hasOwn(defaults, name) || !args[index + 1] || args[index + 1].startsWith('--')) {
      throw new Error(`Unknown or incomplete option: ${args[index]}`);
    }
    result[name] = args[index + 1];
  }
  return result;
}
