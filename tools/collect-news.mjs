import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { primaryEditorialIds, sources } from './news-sources.mjs';
import { NewsError, requestClient } from './news-fetch.mjs';
import { canonicalUrl } from './automation/state.mjs';
import { feedText as text, parseFeed } from './news-xml.mjs';

const now = new Date();
const store = process.env.PORTAL_AUTOMATION_STATE
  ? pathToFileURL(resolve(process.env.PORTAL_AUTOMATION_STATE) + sep)
  : new URL('../.wrangler/', import.meta.url);
const archive = new URL('portal-news.json', store);
const scope = process.argv[2] || 'all';
if (!['all', 'general', 'security','turkish'].includes(scope)) throw new Error('Invalid news collection scope.');
const selectedIds=new Set(process.argv.slice(3));
if ([...selectedIds].some(id=>!sources.some(source=>source.id===id))) throw new Error('Invalid source ID');
const active = sources.filter(source => (!selectedIds.size||selectedIds.has(source.id)) && (scope === 'all' ||
  (scope === 'turkish' ? source.language === 'tr' || source.topicAnchors?.length : (source.category === 'security') === (scope === 'security'))));
const request = requestClient({ requests: active.length * 2 });
const limitPerSource = 3;
const headers = { 'User-Agent': 'erdoganozdemir-portal-preview/1.0', Accept: 'application/rss+xml, application/json, application/xml' };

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
  if (['rss','atom'].includes(source.format)) return parseFeed(payload,{base:source.url,allowLongExcerpt:false,format:source.format==='atom'?'atom':undefined});
  const data = JSON.parse(payload);
  if (source.format === 'steam-announcement') {
    if (data.appnews?.appid !== source.appId) throw new NewsError('unexpected Steam app');
    return data.appnews.newsitems.filter(item => item.feedname === 'steam_community_announcements' &&
      Number.isSafeInteger(item.date)).map(item => ({
      title:item.title,url:item.url,date:new Date(item.date*1000).toISOString(),
      evidence:text(String(item.contents ?? '').replace(/\[[^\]]*\]/g,' ')).slice(0,450)
    }));
  }
  if (source.format === 'github') {
    return data.filter(item => !item.draft && !item.prerelease).map(item => ({
      title: item.name || item.tag_name, url: item.html_url, date: item.published_at
    }));
  }
  if (source.format === 'ghsa') {
    return data.filter(item => item.type === 'reviewed' && !item.withdrawn_at).map(item => {
      const cvss = item.cvss_severities?.cvss_v4?.vector_string ? item.cvss_severities.cvss_v4 : item.cvss_severities?.cvss_v3;
      return { title: item.summary, url: item.html_url, date: item.published_at, cve: item.cve_id,
        severity: Number.isFinite(cvss?.score) && /^CVSS:[34]\.[01]\//.test(cvss.vector_string ?? '')
          ? { label: item.severity, score: cvss.score, version: cvss.vector_string.slice(5, 8), authority:'GitHub Security Advisories' }
          : null };
    });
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
  if (source.titleFilter && !source.titleFilter.test(item.title)) return null;
  const url = new URL(item.url);
  if(source.upgradeFeedLinks && source.hosts.includes(url.host) && url.protocol==='http:') url.protocol='https:';
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  if (source.hosts && !source.hosts.includes(url.host)) return null;
  if (source.pathPrefix && !url.pathname.startsWith(source.pathPrefix)) return null;
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (/^utm_|^fbclid$|^gclid$/i.test(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  const date = new Date(item.date);
  if (!Number.isFinite(date.getTime()) || date > now) return null;
  const normalizedHeadline = item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ');
  const topicAnchor = source.topicAnchors?.find(anchor=>normalizedHeadline.includes(anchor));
  return {
    id: createHash('sha256').update(item.cve || canonicalUrl(url.href)).digest('hex').slice(0, 16),
    status: 'source-verified', reviewStatus: 'pending-review',
    category: source.category,
    sourceId: source.id, sourceName: source.name,
    discoveryOnly: Boolean(source.discoveryOnly || (source.releaseDiscoveryOnly && !primaryEditorialIds.has(source.id)) || source.revisionFeed || item.dateKind==='updated'), publisherGroup: source.publisherGroup ?? (source.id === 'msrc' || source.id === 'azure' ? 'microsoft' : source.id),
    ...(topicAnchor ? {topicAnchor} : {}),
    sourceLanguage: source.language ?? 'en',
    sourceUrl: url.href, publishedAt: date.toISOString(), dateKind: source.revisionFeed ? 'updated' : item.dateKind || 'published',
    ...(item.image ? {feedImage:item.image} : {}), sourceHeadline: item.title, title: source.language === 'tr' ? { en: item.title, tr: item.title } : { en: item.title, tr: null },
    summary: { en: null, tr: null }, evidence: source.discoveryOnly ? null : (item.evidence || null),
    ...(item.cve ? { cve: item.cve, severity: item.severity ?? null, exploited: item.exploited ?? null } : {})
  };
}

function deduplicate(records) {
  const output = new Map();
  const headlines = new Set();
  for (const item of records.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))) {
    const identity = item.cve || canonicalUrl(item.sourceUrl);
    const previous = output.get(identity);
    if (previous?.cve) {
      output.set(identity, { ...previous, severity: previous.severity ?? item.severity, exploited: previous.exploited ?? item.exploited });
      continue;
    }
    const headline = item.title.en.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const key = headline + item.publishedAt.slice(0, 10);
    if (previous || (headline.length >= 15 && headlines.has(key))) continue;
    output.set(identity, item);
    headlines.add(key);
  }
  return [...output.values()];
}

const results = await Promise.all(active.map(async (source) => {
  try {
    const url = typeof source.url === 'function' ? source.url(now) : source.url;
    const token = process.env.GITHUB_TOKEN;
    const github = new URL(url).origin === 'https://api.github.com' && token;
    const payload = await request(url, github ? { headers:{...headers,Authorization:'Bearer '+token},redirect:'error' } : { headers });
    const decisions = decode(source, payload).map((item,index) => ({
      index,record:normalize(source,item),
      code:source.titleFilter && !source.titleFilter.test(item.title) ? 'source_policy' : 'invalid_metadata'
    }));
    const articles = decisions.flatMap(item=>item.record?[item.record]:[])
      .sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,primaryEditorialIds.has(source.id) ? 5 : limitPerSource);
    const rejected=decisions.filter(item=>!item.record).map(({index,code})=>({index,code}));
    return {source:source.id,articles,rejected,status:articles.length?'ok':'empty'};
  } catch (error) {
    return { source: source.id, articles: [], status: error instanceof NewsError ? error.message : error instanceof SyntaxError ? 'invalid JSON response' : 'unexpected source schema' };
  }
}));

const discovered = results.flatMap(result=>result.articles);
const fresh=discovered.filter(item=>!item.discoveryOnly);
await mkdir(store,{recursive:true});
await writeFile(new URL('portal-discovery.json',store),JSON.stringify({collectedAt:now.toISOString(),
  articles:deduplicate(discovered.filter(item=>item.discoveryOnly))})+'\n');
for (const result of results) console.log(result.source + ': ' + result.status + ' (' + result.articles.length + ')');
const sourceReport=results.map(({source,status,articles,rejected})=>({
  source,status,count:articles.length,...(rejected ? {rejected} : {code:'source_unavailable'})
}));
await mkdir(store, {recursive:true});
await writeFile(new URL('portal-source-report.json',store),JSON.stringify({checkedAt:now.toISOString(),sources:sourceReport})+'\n');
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
  console.log(JSON.stringify({ discovered: fresh.length, fresh: deduplicate(fresh).length, archived: articles.length, categories: counts, sources:sourceReport.map(({rejected,...entry})=>({...entry,rejected:rejected?.length??0})) }));
}
