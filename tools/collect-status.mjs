import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { requestClient } from './news-fetch.mjs';

const providers = [
  { origin: 'https://www.cloudflarestatus.com', name: 'Cloudflare Status', type: 'statuspage' },
  { origin: 'https://www.githubstatus.com', name: 'GitHub Status', type: 'statuspage' },
  { origin: 'https://status.cloud.google.com', name: 'Google Cloud Service Health', type: 'google' }
];
const request = requestClient({ requests: providers.length * 2 });
const timestamp = value => Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;

function decode(provider, payload) {
  const google = provider.type === 'google';
  const incidents = google ? payload : payload.incidents;
  return incidents.slice(0, 12).flatMap(item => {
    const id = item.id;
    const title = google ? item.external_desc : item.name;
    const startedAt = timestamp(google ? item.begin : (item.started_at ?? item.created_at));
    const updatedAt = timestamp(google ? item.modified : item.updated_at);
    const resolvedAt = timestamp(google ? item.end : item.resolved_at);
    const state = google ? item.most_recent_update?.status : item.status;
    const impact = google ? item.severity : item.impact;
    const path = google ? item.uri : item.shortlink;
    if (typeof id !== 'string' || !/^[a-z0-9-]+$/i.test(id) || typeof title !== 'string' ||
        !title.trim() || !startedAt || !updatedAt || !state || !path) return [];
    if (['maintenance', 'scheduled', 'in_progress', 'verifying'].includes(impact)) return [];
    const link = new URL(path, provider.origin);
    const trusted = new URL(provider.origin);
    if (link.protocol !== 'https:' || (link.hostname !== trusted.hostname && link.hostname !== 'stspg.io')) return [];
    const names = google ? item.affected_products : item.components;
    const services = (names ?? []).map(service => service.title ?? service.name).filter(name => typeof name === 'string');
    return [{
      id, category: 'status', kind: 'incident', status: 'source-verified', sourceName: provider.name,
      sourceUrl: link.href, publishedAt: startedAt, dateKind: 'started',
      title: { tr: null, en: title.trim().replace(/\s+/g, ' ').slice(0, 350) },
      summary: { tr: null, en: null },
      incident: {
        startedAt, updatedAt, resolvedAt, services, state, impact: impact ?? null,
        resolved: Boolean(resolvedAt) || ['resolved', 'completed', 'RESOLVED', 'AVAILABLE', 'SERVICE_AVAILABLE'].includes(state)
      }
    }];
  });
}

const checkedAt = new Date().toISOString();
const results = await Promise.all(providers.map(async provider => {
  const endpoint = provider.type === 'google' ? '/incidents.json' : '/api/v2/incidents.json';
  try {
    const payload = await request(provider.origin + endpoint, {
      headers: { Accept: 'application/json', 'User-Agent': 'erdoganozdemir-portal-preview/1.0' }
    });
    return { source: provider.name, ok: true, incidents: decode(provider, JSON.parse(payload)) };
  } catch {
    return { source: provider.name, ok: false, incidents: [] };
  }
}));
for (const result of results) console.log(result.source + ': ' + (result.ok ? result.incidents.length + ' records' : 'unavailable'));
const store = process.env.PORTAL_AUTOMATION_STATE
  ? pathToFileURL(resolve(process.env.PORTAL_AUTOMATION_STATE) + sep)
  : new URL('../.wrangler/', import.meta.url);
const archive = new URL('portal-status.json', store);
let previous = [];
try {
  previous = JSON.parse(await readFile(archive, 'utf8')).results;
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
for (const result of results) {
  if (!result.ok) {
    const prior = previous.find(item => item.source === result.source);
    if (prior?.lastKnown) result.lastKnown = prior.lastKnown;
    else if (prior?.ok) result.lastKnown = { checkedAt: prior.checkedAt, state: 'stale', incidents: prior.incidents };
  }
  result.checkedAt = checkedAt;
}
await mkdir(store, { recursive: true });
const temp = new URL('portal-status-' + process.pid + '.tmp', store);
await writeFile(temp, JSON.stringify({ checkedAt, results }, null, 2) + '\n', { flag: 'wx' });
await rename(temp, archive);
if (!results.some(result => result.ok)) process.exitCode = 1;
