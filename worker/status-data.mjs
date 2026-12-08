export const providers = [
  { origin: 'https://www.cloudflarestatus.com', name: 'Cloudflare Status', type: 'statuspage' },
  { origin: 'https://www.githubstatus.com', name: 'GitHub Status', type: 'statuspage' },
  { origin: 'https://status.cloud.google.com', name: 'Google Cloud Service Health', type: 'google' }
];
const timestamp = value => Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;

export function decode(provider, payload) {
  const google = provider.type === 'google';
  const incidents = google ? payload : payload?.incidents;
  if (!Array.isArray(incidents) || incidents.length > 10000) throw Error('Invalid incident feed');
  return incidents.flatMap(item => {
    const id = item.id;
    const title = google ? item.external_desc : item.name;
    const startedAt = timestamp(google ? item.begin : (item.started_at ?? item.created_at));
    const updatedAt = timestamp(google ? item.modified : item.updated_at);
    const resolvedAt = timestamp(google ? item.end : item.resolved_at);
    const state = google ? (item.status ?? item.most_recent_update?.status) : item.status;
    const impact = google ? (item.severity ?? item.most_recent_update?.severity) : item.impact;
    const path = google ? item.uri : item.shortlink;
    if (typeof id !== 'string' || !/^[a-z0-9-]+$/i.test(id) || typeof title !== 'string' ||
        !title.trim() || !startedAt || !updatedAt || !state || !path) throw Error('Incomplete incident record');
    if (['maintenance', 'scheduled', 'in_progress', 'verifying'].includes(impact)) return [];
    const link = new URL(path, provider.origin);
    const trusted = new URL(provider.origin);
    if (link.protocol !== 'https:' || link.username || link.password || (link.hostname !== trusted.hostname && link.hostname !== 'stspg.io')) throw Error('Unexpected incident URL');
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
  }).sort((a,b) => Number(a.incident.resolved) - Number(b.incident.resolved) ||
    b.incident.updatedAt.localeCompare(a.incident.updatedAt)).slice(0, 12);
}

export function retainStatus(result, prior, checkedAt, previousCheck) {
  const lastKnown = prior?.ok
    ? { checkedAt: prior.checkedAt ?? previousCheck, incidents: prior.incidents }
    : prior?.lastKnown;
  return { ...result, checkedAt, ...(!result.ok && lastKnown?.checkedAt ? { lastKnown } : {}) };
}

export const providerUrl = provider => provider.origin + (provider.type === 'google' ? '/incidents.json' : '/api/v2/incidents/unresolved.json');
