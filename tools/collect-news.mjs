import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { sources } from './news-sources.mjs';
import { NewsError, requestClient } from './news-fetch.mjs';

const now = new Date();
const store = new URL('../.wrangler/', import.meta.url);
const archive = new URL('portal-news.json', store);
const request = requestClient({ requests: sources.length * 2 });
const limitPerSource = 3;
const headers = { 'User-Agent': 'erdoganozdemir-portal-preview/1.0', Accept: 'application/rss+xml, application/json, application/xml' };

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function text(value = '') {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
      if (entity[0] !== '#') return entities[entity.toLowerCase()] ?? match;
      const hex = entity[1].toLowerCase() === 'x';
      const point = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return point > 0 && point <= 0x10FFFF && !(point >= 0xD800 && point <= 0xDFFF) ? String.fromCodePoint(point) : '';
    }).replace(/\s+/g, ' ').trim();
}

function rss(payload) {
  if (!/<rss(?:\s|>)/i.test(payload)) throw new NewsError('expected an RSS document');
  return Array.from(payload.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi), ([, item]) => {
    const field = (tag) => text(item.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'))?.[1]);
    return { title: field('title'), url: field('link'), date: field('pubDate') };
  });
}

function nvd(record) {
  const { id, published, metrics = {}, vulnStatus } = record.cve;
  if (vulnStatus === 'Rejected') return null;
  const versions = ['cvssMetricV40', 'cvssMetricV31', 'cvssMetricV30', 'cvssMetricV2'];
  const metric = versions.flatMap(key => metrics[key] ?? [])
    .find(item => item.type === 'Primary' && (item.cvssData?.baseSeverity || item.baseSeverity));
  return {
    title: id, date: published.endsWith('Z') ? published : published + 'Z',
    url: 'https://nvd.nist.gov/vuln/detail/' + id, cve: id,
    severity: metric ? {
      label: metric.cvssData.baseSeverity ?? metric.baseSeverity,
      score: metric.cvssData.baseScore, version: metric.cvssData.version,
      authority: metric.source
    } : null
  };
}

function decode(source, payload) {
  if (source.format === 'rss') return rss(payload);
  const data = JSON.parse(payload);
  if (source.format === 'github') {
    return data.filter(item => !item.draft && !item.prerelease).map(item => ({
      title: item.name || item.tag_name, url: item.html_url, date: item.published_at
    }));
  }
  if (source.format === 'cisa') {
    return data.vulnerabilities.map(item => ({
      title: item.cveID + ' · ' + item.vulnerabilityName, url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=' + item.cveID,
      date: item.dateAdded, cve: item.cveID, exploited: true, dateKind: 'catalog-added'
    }));
  }
  return data.vulnerabilities.map(nvd).filter(Boolean);
}

function normalize(source, item) {
  if (!item.title || item.title.length > 350 || !item.date || !URL.canParse(item.url)) return null;
  const url = new URL(item.url);
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (/^utm_|^fbclid$|^gclid$/i.test(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  const date = new Date(item.date);
  if (!Number.isFinite(date.getTime()) || date > now) return null;
  return {
    id: createHash('sha256').update(item.cve || url.href.replace(/\/$/, '')).digest('hex').slice(0, 16),
    status: 'source-verified', reviewStatus: 'pending-review', category: source.category, sourceId: source.id, sourceName: source.name,
    sourceUrl: url.href, publishedAt: date.toISOString(), dateKind: item.dateKind || 'published',
    title: { en: item.title, tr: null }, summary: { en: null, tr: null },
    ...(item.cve ? { cve: item.cve, severity: item.severity ?? null, exploited: item.exploited ?? null } : {})
  };
}

function deduplicate(records) {
  const output = new Map();
  const headlines = new Set();
  for (const item of records.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))) {
    const previous = output.get(item.id);
    if (previous?.cve) {
      output.set(item.id, { ...previous, severity: previous.severity ?? item.severity, exploited: previous.exploited ?? item.exploited });
      continue;
    }
    const headline = item.title.en.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const key = headline + item.publishedAt.slice(0, 10);
    if (previous || (headline.length >= 15 && headlines.has(key))) continue;
    output.set(item.id, item);
    headlines.add(key);
  }
  return [...output.values()];
}

const results = await Promise.all(sources.map(async (source) => {
  try {
    const url = typeof source.url === 'function' ? source.url(now) : source.url;
    const payload = await request(url, { headers });
    const articles = decode(source, payload).map(item => normalize(source, item)).filter(Boolean)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, limitPerSource);
    return { source: source.id, articles, status: articles.length ? 'ok' : 'empty' };
  } catch (error) {
    return { source: source.id, articles: [], status: error instanceof NewsError ? error.message : 'unsupported response' };
  }
}));

const fresh = results.flatMap(result => result.articles);
for (const result of results) console.log(result.source + ': ' + result.status + ' (' + result.articles.length + ')');
if (!fresh.length) {
  console.error('No fresh records. The existing local archive is preserved.');
  process.exitCode = 1;
} else {
  let previous = [];
  try {
    previous = JSON.parse(await readFile(archive, 'utf8')).articles;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const articles = deduplicate([...fresh, ...previous]).slice(0, 90);
  await mkdir(store, { recursive: true });
  const temp = new URL('portal-news-' + process.pid + '.tmp', store);
  await writeFile(temp, JSON.stringify({ collectedAt: now.toISOString(), articles }, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, archive);
  const counts = articles.reduce((result, item) => ({ ...result, [item.category]: (result[item.category] ?? 0) + 1 }), {});
  console.log(JSON.stringify({ fresh: deduplicate(fresh).length, archived: articles.length, categories: counts }));
}
