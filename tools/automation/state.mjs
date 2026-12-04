import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';

export const repo = new URL('../../', import.meta.url);
export const state = process.env.PORTAL_AUTOMATION_STATE
  ? pathToFileURL(resolve(process.env.PORTAL_AUTOMATION_STATE) + sep)
  : new URL('.wrangler/automation/', repo);
export const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export async function readJson(base, file, fallback) {
  try {
    return JSON.parse(await readFile(new URL(file, base), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw error;
  }
}

export async function save(file, data) {
  await mkdir(state, { recursive: true });
  const temp = new URL(randomUUID() + '.tmp', state);
  await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, new URL(file, state));
}

export function canonicalUrl(value) {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  url.hash = '';
  for (const name of [...url.searchParams.keys()]) if (/^utm_|^fbclid$|^gclid$/i.test(name)) url.searchParams.delete(name);
  url.searchParams.sort();
  return url.origin + url.pathname.replace(/\/$/, '') + url.search;
}
