import { readFileSync } from 'node:fs';

const categories = {
  all: ['Tümü', 'All'], ai: ['Yapay Zekâ', 'AI'], security: ['Siber Güvenlik', 'Cybersecurity'],
  cloud: ['Cloud & Altyapı', 'Cloud & Infrastructure'], oss: ['Açık Kaynak', 'Open Source'],
  guides: ['Teknik Rehberler', 'Technical Guides'], projects: ['Projelerimiz', 'Our Projects']
};
const marks = { ai: '✦', security: '◇', cloud: '☁', oss: '⌘', guides: '▤', projects: '↗' };
const statusSources = {
  'Cloudflare Status': 'https://www.cloudflarestatus.com/',
  'GitHub Status': 'https://www.githubstatus.com/',
  'Google Cloud Service Health': 'https://status.cloud.google.com/'
};
const hour = 3600000;

const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);
const localized = (tr, en) => `data-tr="${escape(tr)}" data-en="${escape(en)}"`;
const copy = (tr, en) => `<span ${localized(tr, en)}>${escape(tr)}</span>`;
const read = (root, path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const dateAt = (value, locale, withTime) => new Intl.DateTimeFormat(locale, {
  dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}), timeZone: 'UTC'
}).format(new Date(value)) + (withTime ? ' UTC' : '');

function safeUrl(value) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}

function approvedNews(root) {
  const { schemaVersion, articles } = read(root, 'content/approved-news.json');
  if (schemaVersion !== 1 || !Array.isArray(articles) || !articles.length) throw new Error('Approved news dataset is empty or invalid.');
  const ids = new Set();
  const urls = new Set();
  const cves = new Set();
  for (const story of articles) {
    if (story.status !== 'source-verified' || story.reviewStatus !== 'approved' ||
        typeof story.id !== 'string' || !/^[a-z0-9-]+$/.test(story.id) ||
        !Object.hasOwn(marks, story.category) || !safeUrl(story.sourceUrl) ||
        !Number.isFinite(Date.parse(story.publishedAt)) ||
        ![story.sourceName, story.title?.tr, story.title?.en, story.summary?.tr, story.summary?.en]
          .every(value => typeof value === 'string' && value.trim())) {
      throw new Error('Invalid or unapproved record in approved news.');
    }
    const url = new URL(story.sourceUrl);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (/^utm_|^fbclid$|^gclid$/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    const canonical = url.origin + url.pathname.replace(/\/$/, '') + url.search;
    const cve = story.cve?.toUpperCase();
    if (ids.has(story.id) || urls.has(canonical) || (cve && cves.has(cve))) throw new Error('Duplicate approved news record.');
    ids.add(story.id);
    urls.add(canonical);
    if (cve) cves.add(cve);
  }
  if (!articles.some(story => story.id === 'loopwords-launch' && story.sourceUrl === 'https://erdoganozdemir.com/loopwords/')) {
    throw new Error('Approved LoopWords announcement is missing.');
  }
  return articles.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

function priority(story) {
  const score = story.severity?.score ?? 0;
  if (score >= 9) return 4;
  if (score >= 7 || story.exploited) return 3;
  return score >= 4 ? 2 : story.priority ?? 0;
}

function timestamp(value, withTime = false) {
  return `<time datetime="${escape(value)}" ${localized(dateAt(value, 'tr-TR', withTime), dateAt(value, 'en-GB', withTime))}>${escape(dateAt(value, 'tr-TR', withTime))}</time>`;
}

function publication(story) {
  return `<div class="publication"><a href="${escape(story.sourceUrl)}" data-story-source>${escape(story.sourceName)}</a>${timestamp(story.publishedAt)}</div>`;
}

function meta(story) {
  return `<div class="meta">${copy(...categories[story.category])}</div>`;
}

function visual(story) {
  return `<span class="category-mark" aria-hidden="true">${marks[story.category]}</span>`;
}

function link(story, label) {
  return `<a href="#story-${story.id}" data-story="${story.id}">${label}</a>`;
}

function details(story) {
  const { severity, exploited } = story;
  const facts = [];
  if (severity) facts.push(`CVSS ${severity.version} · ${severity.label} · ${severity.score} (${severity.authority})`);
  if (exploited) facts.push('CISA KEV');
  return `${facts.length ? '<p class="security-facts">' + escape(facts.join(' · ')) + '</p>' : ''}
    <p ${localized(story.summary.tr, story.summary.en)}>${escape(story.summary.tr)}</p>`;
}

function statusEdition(root, useLocal) {
  let snapshot = read(root, 'content/status-snapshot.json');
  if (useLocal) {
    try {
      const candidate = read(root, '.wrangler/portal-status.json');
      if (Date.parse(candidate.checkedAt) >= Date.parse(snapshot.checkedAt)) snapshot = candidate;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const check = Date.parse(snapshot.checkedAt);
  const expires = check + hour;
  const fresh = Number.isFinite(check) && check <= Date.now() && expires > Date.now();
  const breaking = [];
  const providers = Object.entries(statusSources).map(([name, url]) => {
    const source = snapshot.results.find(result => result.source === name);
    const incidents = source?.ok ? source.incidents.filter(story => /^[a-z0-9-]+$/.test(story.id) &&
      safeUrl(story.sourceUrl) && story.incident?.startedAt && story.incident?.updatedAt) : [];
    if (fresh) breaking.push(...incidents.filter(story => !story.incident.resolved &&
      ['high', 'major', 'critical'].includes(story.incident.impact) &&
      Date.parse(story.incident.updatedAt) >= Date.now() - 24 * hour));
    return `<article class="status-provider">
      <h3><a href="${url}">${name}</a></h3>
      <p class="status-note">${source?.ok
        ? `${copy('Son kontrol', 'Last checked')} ${timestamp(snapshot.checkedAt, true)} ·
          <span data-status-fresh${fresh ? '' : ' hidden'}>${copy('Son kontrol kaydı', 'Latest checked snapshot')}</span>
          <span data-status-stale${fresh ? ' hidden' : ''}>${copy('Güncelliğini yitirmiş kayıt', 'Stale snapshot')}</span>`
        : `${copy('Durum bilinmiyor · kaynak doğrulanamadı', 'Status unknown · source unavailable')} ·
          ${copy('Son deneme', 'Last attempted')} ${timestamp(snapshot.checkedAt, true)}`}</p>
      ${incidents.map(story => {
        const { startedAt, updatedAt, resolvedAt, services, state, resolved } = story.incident;
        return `<div class="incident" id="status-${story.id}">
          <h4><a href="${escape(story.sourceUrl)}" lang="en">${escape(story.title.en)}</a></h4>
          <p class="source-language" lang="tr">Özgün başlık · Çeviri incelemede</p>
          <p>${services.length ? escape(services.join(', ')) : copy('Etkilenen servis belirtilmedi', 'Affected service unspecified')}</p>
          <p>${copy(resolved ? 'Çözüldü' : 'Son kayıtta açık', resolved ? 'Resolved' : 'Open at last check')} · ${escape(state)}</p>
          <p>${copy('Başlangıç', 'Started')} ${timestamp(startedAt, true)} · ${copy('Son güncelleme', 'Last updated')} ${timestamp(updatedAt, true)}
          ${resolvedAt ? ' · ' + copy('Çözülme', 'Resolved at') + ' ' + timestamp(resolvedAt, true) : ''}</p>
        </div>`;
      }).join('')}
    </article>`;
  });
  const ticker = breaking.sort((a, b) => Date.parse(b.incident.updatedAt) - Date.parse(a.incident.updatedAt)).slice(0, 3)
    .map(story => `<a href="#status-${story.id}">${escape(story.sourceName)} · ${copy('Önemli servis olayı', 'Major service incident')}</a>`).join('');
  return { providers: providers.join(''), ticker, expires };
}

export function renderPortal(root, useLocalStatus = false) {
  const stories = approvedNews(root);
  const status = statusEdition(root, useLocalStatus);
  const announcement = stories.find(story => story.id === 'loopwords-launch');
  const latest = stories.filter(story => story !== announcement);
  const featured = [announcement, ...latest].slice(0, 5);
  const readStory = copy('Haberi incele', 'Read the story');
  const slides = featured.map((story, index) => `<article class="feature" aria-label="${index + 1} / ${featured.length}">
    <div class="feature-content">${visual(story)}${meta(story)}
    <h2>${copy(story.title.tr, story.title.en)}</h2>${publication(story)}${details(story)}
    <div class="story-link">${link(story, readStory)}</div></div></article>`).join('');
  const featuredHtml = `<div class="headlines">
    <div class="headline-track" id="headline-track" tabindex="0" role="region" aria-label="Manşetler">${slides}</div>
    <div class="headline-controls" hidden>
      <button class="icon-button" type="button" data-direction="-1" aria-controls="headline-track" aria-label="Önceki manşet">‹</button>
      <span class="headline-index" role="status" aria-live="off">1 / ${featured.length}</span>
      <button class="icon-button" type="button" data-direction="1" aria-controls="headline-track" aria-label="Sonraki manşet">›</button>
      <button class="headline-play" type="button" aria-controls="headline-track">${copy('Duraklat', 'Pause')}</button>
    </div></div>`;
  const brief = `<aside class="brief"><span class="eyebrow" data-tr="GÜNDEM" data-en="BRIEFING">GÜNDEM</span><h2>${copy('Son Gelişmeler', 'Latest Updates')}</h2><div class="brief-list">${latest.slice(0, 3).map(story =>
    `<article class="brief-card">${visual(story)}<div>${meta(story)}<h3>${link(story, copy(story.title.tr, story.title.en))}</h3>${publication(story)}</div></article>`).join('')}</div></aside>`;
  const filters = Object.entries(categories).map(([id, [tr, en]]) =>
    `<button type="button" data-category="${id}" aria-pressed="${id === 'all'}" ${localized(tr, en)}>${escape(tr)}</button>`).join('');
  const cards = stories.map(story => `<article class="news-card" id="story-${story.id}" data-category="${story.category}" data-published="${Date.parse(story.publishedAt)}" data-priority="${priority(story)}">
    <div class="card-copy">${meta(story)}<h3>${copy(story.title.tr, story.title.en)}</h3>${publication(story)}${details(story)}
    <div class="story-link">${link(story, readStory)}</div></div></article>`).join('');
  const sections = { featured: featuredHtml, brief, ticker: status.ticker, filters, cards, status: status.providers };
  return readFileSync(new URL('index.html', root), 'utf8')
    .replace('<aside class="bulletin"', `<aside class="bulletin"${status.ticker ? '' : ' hidden'}`)
    .replace('<body>', `<body data-status-expires="${status.expires}">`)
    .replace(/<!-- (featured|brief|ticker|filters|cards|status) -->/g, (_, section) => sections[section]);
}
