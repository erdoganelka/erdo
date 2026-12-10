import { readFileSync } from 'node:fs';
import { approvedMedia, embedSource, mediaAsset, officialVideos } from './media.mjs';
import { homepageTools, renderToolPages } from './render-tools.mjs';
import { homepageSecurity, renderSecurity } from './render-security.mjs';
import { editorialLabels, topicCategories } from './automation/topics.mjs';

const categories = {
  all: ['Tümü', 'All'], ai: ['Yapay Zekâ', 'AI'], security: ['Siber Güvenlik', 'Cybersecurity'],
  cloud: ['Cloud & Altyapı', 'Cloud & Infrastructure'], oss: ['Açık Kaynak', 'Open Source'],
  ...topicCategories, guides: ['Teknik Rehberler', 'Technical Guides'], projects: ['Projelerimiz', 'Our Projects']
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
const domain = 'https://erdoganozdemir.com';
const read = (root, path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const dateAt = (value, locale, withTime) => new Intl.DateTimeFormat(locale, {
  dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}), timeZone: 'UTC'
}).format(new Date(value)) + (withTime ? ' UTC' : '');

function safeUrl(value) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}

function approvedNews(root, catalog = read(root, 'content/approved-news.json')) {
  const { schemaVersion, articles } = catalog;
  if (schemaVersion !== 1 || !Array.isArray(articles) || !articles.length) throw new Error('Approved news dataset is empty or invalid.');
  const ids = new Set();
  const slugs = new Set();
  const urls = new Set();
  const cves = new Set();
  for (const story of articles) {
    if (story.origin === 'fixture' || story.status !== 'source-verified' || story.reviewStatus !== 'approved' ||
        typeof story.id !== 'string' || !/^[a-z0-9-]+$/.test(story.id) ||
        !Object.hasOwn(categories, story.category) || story.category === 'all' || !safeUrl(story.sourceUrl) ||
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
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(story.slug ?? '') || story.body?.tr?.length !== story.body?.en?.length ||
        !['tr', 'en'].every(lang => Array.isArray(story.body?.[lang]) &&
          story.body[lang].length && story.body[lang].every(paragraph => typeof paragraph === 'string' && paragraph.trim()))) {
      throw new Error('An approved article needs a stable slug and editorial body in both languages.');
    }
    if (ids.has(story.id) || slugs.has(story.slug) || urls.has(canonical) || (cve && cves.has(cve))) throw new Error('Duplicate approved news record.');
    ids.add(story.id);
    slugs.add(story.slug);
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
  if (story.origin === 'fixture') return '<p class="publication">' + copy('Yerel test örneği · Yayın tarihi yok','Local test fixture · No publication date') + '</p>';
  return `<div class="publication"><a href="${escape(story.sourceUrl)}" data-story-source>${escape(story.sourceName)}</a>${timestamp(story.publishedAt)}</div>`;
}

function meta(story) {
  const label = editorialLabels[story.editorialLabel];
  const local = story.origin === 'fixture' ? copy('TEST ÖRNEĞİ','TEST FIXTURE') :
    story.origin === 'local-review' ? copy('YEREL İNCELEME','LOCAL REVIEW') : '';
  return `<div class="meta">${copy(...categories[story.category])}${label ? ' · ' + copy(...label) : ''}${local ? ' · ' + local : ''}</div>`;
}

function mediaImage(item, { thumbnail = false, eager = false, sizes = '100vw' } = {}) {
  const small = mediaAsset(item.thumbnail) ? item.thumbnail : item.imageUrl;
  const source = thumbnail ? small : item.imageUrl;
  const variants = !thumbnail && small !== source && Number.isInteger(item.width) && item.width > 480
    ? ` srcset="${small} 480w, ${source} ${item.width}w" sizes="${sizes}"` : '';
  return `<img${item.mediaType === 'brand-mark' ? ' class="editorial-brand-image"' : ''} src="${source}"${variants} alt="${escape(item.altText.tr)}"
    data-alt-tr="${escape(item.altText.tr)}" data-alt-en="${escape(item.altText.en)}"
    ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function storyImage(story, options = {}, localReview = false) {
  const item = approvedMedia(story, localReview).find(media => media.mediaType !== 'video' && mediaAsset(media.imageUrl));
  return item ? mediaImage(item, options)
    : `<img src="/portal/category-${Object.hasOwn(marks,story.category) ? story.category : 'guides'}.svg" alt="" ${options.eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function video(item) {
  const url = embedSource(item.videoEmbedUrl);
  if (item.mediaType !== 'video' || !url) return '';
  return `<figure class="video-frame"><button type="button" data-video="${escape(url)}"
    ${localized(item.altText.tr, item.altText.en).replaceAll('data-', 'data-video-title-')}>${copy('Videoyu yükle', 'Load video')}</button>
    <figcaption>${escape(item.credit)} · <a href="${escape(item.sourceUrl)}">${copy('Resmî video kaynağı', 'Official video source')}</a></figcaption></figure>`;
}

function mediaCaption(item) {
  return `${item.mediaType === 'brand-mark' ? copy('Marka görseli','Brand image') + ' · ' : item.representative ? copy('Temsili fotoğraf','Representative photo') + ' · ' : item.mediaType === 'editorial-illustration' ? copy('Temsili illüstrasyon', 'Editorial illustration') + ' · ' : ''}
    ${escape(item.credit)} · <a href="${escape(item.sourceUrl)}">${copy('Görsel kaynağı', 'Media source')}</a>
    ${item.licenseUrl === 'https://www.pexels.com/license/' ? ' · <a href="https://www.pexels.com/">Pexels</a>' : ''}
    ${safeUrl(item.licenseUrl) ? ` · <a href="${escape(item.licenseUrl)}">${escape(item.license)}</a>` : ''}
    ${item.transformed ? ' · ' + copy('Yeniden boyutlandırıldı ve WebP biçimine dönüştürüldü','Resized and converted to WebP') : ''}`;
}

function gallery(record, className = '') {
  const entries = approvedMedia(record).map(item => item.mediaType === 'video' ? video(item) : mediaAsset(item.imageUrl)
    ? `<figure>${mediaImage(item, { sizes: '(max-width: 760px) 100vw, 760px' })}
      <figcaption>${mediaCaption(item)}</figcaption></figure>`
    : '').filter(Boolean);
  return entries.length ? `<div class="media-gallery ${className}">${entries.join('')}</div>` : '';
}

const articleUrl = story => '/news/' + story.slug + '/';

function link(story, label) {
  return `<a href="${articleUrl(story)}">${label}</a>`;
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
    const attempt = source && (source.checkedAt ?? snapshot.checkedAt);
    const success = source?.ok ? attempt : source?.lastKnown?.checkedAt;
    const incidents = (source?.ok ? source.incidents : source?.lastKnown?.incidents ?? [])
      .filter(story => /^[a-z0-9-]+$/i.test(story.id) &&
        safeUrl(story.sourceUrl) && story.incident?.startedAt && story.incident?.updatedAt);
    const open = incidents.some(story => !story.incident.resolved);
    if (fresh && source?.ok) breaking.push(...incidents.filter(story => !story.incident.resolved &&
      ['high', 'major', 'critical'].includes(story.incident.impact) &&
      Date.parse(story.incident.updatedAt) >= Date.now() - 24 * hour));
    return `<article class="status-provider">
      <h3><a href="${url}">${name}</a></h3>
      <p class="status-note">${!attempt ? copy('Kaynak henüz kontrol edilmedi', 'Source not checked yet')
        : !source.ok ? copy('Veri alınamadı', 'Source unavailable')
        : `<span data-status-fresh${fresh ? '' : ' hidden'}>${open
          ? copy('Aktif olay var', 'Active incident')
          : copy('Aktif olay yok', 'No active incident')}</span>
          <span data-status-stale${fresh ? ' hidden' : ''}>${copy('Veri güncel değil', 'Snapshot is stale')}</span>`}</p>
      <p class="status-note">${copy('Son başarılı kontrol', 'Last successful check')} · ${success ? timestamp(success, true) : '—'}<br>
      ${copy('Son kontrol denemesi', 'Last attempted check')} · ${attempt ? timestamp(attempt, true) : '—'}</p>
      ${incidents.map(story => {
        const { startedAt, updatedAt, resolvedAt, services, resolved } = story.incident;
        return `<div class="incident" id="status-${story.id}">
          <h4><a href="${escape(story.sourceUrl)}" lang="en">${escape(story.title.en)}</a></h4>
          <p class="source-language">${copy('Özgün kaynak başlığı · İngilizce', 'Original source title · English')}</p>
          <p>${services.length ? escape(services.join(', ')) : copy('Etkilenen servis belirtilmedi', 'Affected service unspecified')}</p>
          <p>${copy(resolved ? 'Çözüldü' : 'Son kayıtta açık', resolved ? 'Resolved' : 'Open at last check')}</p>
          <p>${copy('Başlangıç', 'Started')} ${timestamp(startedAt, true)} · ${copy('Son güncelleme', 'Last updated')} ${timestamp(updatedAt, true)}
          ${resolvedAt ? ' · ' + copy('Çözülme', 'Resolved at') + ' ' + timestamp(resolvedAt, true) : ''}</p>
        </div>`;
      }).join('')}
    </article>`;
  });
  const ticker = breaking.sort((a, b) => Date.parse(b.incident.updatedAt) - Date.parse(a.incident.updatedAt)).slice(0, 3)
    .map(story => `<a href="/radar/#status-${story.id}">${escape(story.sourceName)} · ${copy('Önemli servis olayı', 'Major service incident')}</a>`).join('');
  return { providers: providers.join(''), ticker, expires };
}

export function renderPortal(root, useLocalStatus = false, stories = approvedNews(root)) {
  const videos = officialVideos(root);
  const status = statusEdition(root, useLocalStatus);
  const announcement = stories.find(story => story.id === 'loopwords-launch');
  const latest = stories.filter(story => story !== announcement);
  const featured = [];
  const candidates = [...latest];
  while (featured.length < 4 && candidates.length) {
    const score = item => (item.origin === 'local-review' ? 200 : 0) +
      (Number.isFinite(item.topicScore) && Date.now() - Date.parse(item.publishedAt) <= 72 * hour ? item.topicScore : 0) +
      (approvedMedia(item).length ? 5 : 0) - 24 * featured.filter(other => other.category === item.category).length;
    candidates.sort((a,b) => score(b)-score(a) || b.publishedAt.localeCompare(a.publishedAt));
    featured.push(candidates.shift());
  }
  if (announcement) featured.splice(Math.min(1,featured.length),0,announcement);
  const readStory = copy('Haberi incele', 'Read the story');
  const slides = featured.map((story, index) => `<article class="feature" data-category="${story.category}" aria-label="${index + 1} / ${featured.length}">
    <div class="feature-content">${meta(story)}
    <h2>${copy(story.title.tr, story.title.en)}</h2>${publication(story)}${details(story)}
    <div class="story-link">${link(story, readStory)}</div></div>
    <div class="feature-image">${storyImage(story, { eager: index === 0, sizes: '(max-width: 760px) 100vw, 420px' })}</div></article>`).join('');
  const featuredHtml = `<div class="headlines">
    <div class="headline-track" id="headline-track" tabindex="0" role="region" aria-label="Manşetler">${slides}</div>
    <div class="headline-controls" hidden>
      <button class="icon-button" type="button" data-direction="-1" aria-controls="headline-track" aria-label="Önceki manşet">‹</button>
      <span class="headline-index" role="status" aria-live="off">1 / ${featured.length}</span>
      <button class="icon-button" type="button" data-direction="1" aria-controls="headline-track" aria-label="Sonraki manşet">›</button>
      <button class="headline-play" type="button" aria-controls="headline-track">${copy('Duraklat', 'Pause')}</button>
    </div></div>`;
  const recent = stories.slice(0,8);
  const leadIds = new Set(featured.map(story=>story.id));
  const updates = [...recent.filter(story=>!leadIds.has(story.id)), ...recent.filter(story=>leadIds.has(story.id))].slice(0,4);
  const brief = `<aside class="brief"><h2>${copy('Son Gelişmeler', 'Latest Updates')}</h2><div class="brief-list">${updates.map(story =>
    `<article class="brief-card" data-category="${story.category}">${storyImage(story, { thumbnail: true })}<div>${meta(story)}<h3>${link(story, copy(story.title.tr, story.title.en))}</h3>${publication(story)}</div></article>`).join('')}</div></aside>`;
  const filters = Object.entries(categories).map(([id, [tr, en]]) =>
    `<button type="button" data-category="${id}" aria-pressed="${id === 'all'}" ${localized(tr, en)}>${escape(tr)}</button>`).join('');
  const cards = stories.map((story, index) => `<article class="news-card${index === 0 ? ' news-wide' : ''}" id="story-${story.id}" data-category="${story.category}" data-published="${Date.parse(story.publishedAt) || 0}" data-priority="${priority(story)}">
    ${(index < 3 || approvedMedia(story).length) ? `<a class="news-thumb" href="${articleUrl(story)}" tabindex="-1" aria-hidden="true">${storyImage(story, { thumbnail: true })}</a>` : ''}
    <div class="card-copy">${meta(story)}<h3>${link(story, copy(story.title.tr, story.title.en))}</h3>${publication(story)}${details(story)}
    <div class="story-link">${link(story, readStory)}</div></div></article>`).join('');
  const trending = latest.filter(story => Number.isFinite(story.topicScore) && (story.origin !== undefined || Date.now() - Date.parse(story.publishedAt) <= 72 * hour))
    .sort((a,b)=>Number(leadIds.has(a.id))-Number(leadIds.has(b.id)) || b.topicScore-a.topicScore).slice(0,4);
  const trendingHtml = trending.length ? `<section class="popular-news" aria-labelledby="popular-title">
    <h2 id="popular-title">${copy('Gündemdeki Konular','Trending Topics')}</h2>
    <div class="popular-grid">${trending.map(story=>`<article>${storyImage(story,{thumbnail:true})}<div>${meta(story)}
      <h3>${link(story,copy(story.title.tr,story.title.en))}</h3>${publication(story)}</div></article>`).join('')}</div></section>` : '';
  const sections = { featured: featuredHtml, brief, ticker: status.ticker, filters, cards, trending: trendingHtml,
    'video-strip': videoStrip(videos), 'radar-strip': radarStrip(), 'tools-strip': homepageTools(), 'security-strip': homepageSecurity() };
  return replaceHeader(readFileSync(new URL('index.html', root), 'utf8'), '/')
    .replace('<aside class="bulletin"', `<aside class="bulletin"${status.ticker ? '' : ' hidden'}`)
    .replace('<body>', `<body data-status-expires="${status.expires}">`)
    .replace(/<!-- (featured|brief|ticker|filters|cards|trending|video-strip|radar-strip|tools-strip|security-strip) -->/g, (_, section) => sections[section]);
}

function header(current) {
  const items = [
    ['/', 'Gündem', 'News'], ['/radar/', 'Teknoloji Radarı', 'Tech Radar'],
    ['/videos/', 'Videolar', 'Videos'], ['/tools/', 'Teknoloji Araçları', 'Technology Tools'],
    ['/security/', 'Siber Güvenlik', 'Cyber Security'], ['/projects/', 'Projeler', 'Projects'], ['/about.html', 'Hakkımda', 'About']
  ];
  return `<header class="masthead"><div class="wrap masthead-inner">
    <a class="brand" href="/"><img src="/portal/icon.svg" width="36" height="36" alt="">Erdogan Ozdemir</a>
    <nav class="site-nav" id="portal-navigation" aria-label="Ana menü">${items.map(([href, tr, en]) =>
      `<a href="${href}"${current === href ? ' class="current" aria-current="page"' : ['/tools/','/security/'].includes(href) && current.startsWith(href) ? ' class="current" aria-current="location"' : ''}>${copy(tr, en)}</a>`).join('')}</nav>
    <div class="actions">${current === '/' ? '<button class="icon-button" id="open-search" type="button" aria-label="Ara"><span class="search-icon" aria-hidden="true"></span></button>' : ''}
      <button class="icon-button" id="theme" type="button" aria-label="Temayı değiştir"><span aria-hidden="true">☼</span></button>
      <button class="lang-toggle" id="language" type="button" aria-label="Switch to English" lang="en">EN</button>
      <button class="icon-button portal-menu-toggle" id="portal-menu-toggle" type="button" aria-controls="portal-navigation" aria-expanded="false">${copy('Menü','Menu')}</button></div>
    </div></header>`;
}

export function replaceHeader(html, current) {
  return html.replace(/<header class="masthead">[\s\S]*?<\/header>/, header(current))
    .replaceAll('| Erdoğan Özdemir', '| Erdogan Ozdemir');
}

export function brandLegacyPage(html) {
  return html
    .replace('</head>', '<link rel="icon" href="/portal/icon.svg" type="image/svg+xml"></head>')
    .replace(/(<a [^>]*class="nav-logo"[^>]*>)[\s\S]*?<\/a>/, '$1<img src="/portal/icon.svg" width="27" height="27" alt="">Erdogan Ozdemir</a>')
    .replace(/(<a [^>]*class="footer-logo"[^>]*>)[\s\S]*?<\/a>/, '$1Erdogan Ozdemir</a>');
}

function page(route, title, description, content, attrs = '', articleMeta = '') {
  const [tr, en] = title;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="${escape(description)}">
    <meta property="og:title" content="${escape(tr)}">
    <meta property="og:description" content="${escape(description)}">
    <meta property="og:url" content="${domain + route}">
    <meta property="og:type" content="${/^\/news\/[^/]+\/$/.test(route) ? 'article' : 'website'}">
    ${articleMeta}
    <meta name="color-scheme" content="dark light"><title>${escape(tr)} | Erdogan Ozdemir</title>
    <link rel="canonical" href="${domain + route}"><link rel="icon" href="/portal/icon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/portal/portal.css"><script type="module" src="/portal/contact.js"></script></head>
    <body data-title-en="${escape(en)} | Erdogan Ozdemir" ${attrs}>
    <a class="skip" href="#main">${copy('İçeriğe geç', 'Skip to content')}</a>${header(route)}
    <main id="main" class="wrap editorial-page">${content}</main>
    <footer><div class="wrap footer-inner"><a class="brand" href="/">Erdogan Ozdemir</a><nav aria-label="Alt menü">
    <a href="/news/">${copy('Haber Arşivi', 'News Archive')}</a>
    <a href="/contact.html">${copy('İletişim', 'Contact')}</a></nav></div></footer>
    </body></html>`;
}

function articlePage(story, stories, reviewRoutes = new Map()) {
  const route = articleUrl(story);
  const [tr, en] = [story.title.tr, story.title.en];
  const ignored = new Set(['with','from','this','that','more','report','reports','reportedly','adds','news','after','through','new']);
  const words = item => new Set((item.sourceHeadline ?? item.title.en).toLowerCase().match(/[\p{L}\d]{4,}/gu)?.filter(word=>!ignored.has(word)) ?? []);
  const lead = words(story);
  const related = stories.filter(other => other !== story).map(other=>({
    other, score: [...words(other)].filter(word=>lead.has(word)).length * 3 + Number(other.category === story.category) * 2
  })).filter(row=>row.score >= 5).sort((a,b)=>b.score-a.score || b.other.publishedAt.localeCompare(a.other.publishedAt))
    .slice(0,3).map(row=>row.other);
  const paragraphs = story.body.tr.map((paragraph, index) =>
    `<p ${localized(paragraph, story.body.en[index])}>${escape(paragraph)}</p>`).join('');
  const localReview = reviewRoutes.has(story.id) || story.origin === 'local-review' || story.origin === 'fixture';
  const cover = approvedMedia(story, localReview).find(item => item.mediaType !== 'video' && mediaAsset(item.imageUrl));
  const rest = { media: (story.media ?? []).filter(item => item !== cover) };
  const references = (story.references ?? []).filter(ref => safeUrl(ref.url));
  const reviewNotice = story.reviewValidation === 'pass'
    ? copy('Groq doğrulaması geçti · Sahip incelemesi bekliyor','Groq validation passed · Owner review pending')
    : story.reviewValidation ? copy('Groq taslağı · Doğrulama geçmedi, yalnız inceleme','Groq draft · Validation failed, review only') : '';
  const caption = cover
    ? `<figcaption>${mediaCaption(cover)}${cover.localReview ? ' · ' + copy('Görsel incelemesi bekleniyor', 'Image review pending') : ''}</figcaption>`
    : `<figcaption>${copy('Kategori illüstrasyonu', 'Category illustration')}</figcaption>`;
  const url = domain + route;
  const incident = story.incident;
  const context = incident ? `<dl class="article-facts">
    <dt>${copy('Sağlayıcı', 'Provider')}</dt><dd>${escape(story.sourceName)}</dd>
    <dt>${copy('Etkilenen servisler', 'Affected services')}</dt><dd>${escape(incident.services?.join(', ') || '—')}</dd>
    <dt>${copy('Doğrulanmış kapsam', 'Confirmed scope')}</dt><dd>${incident.scope ? copy(incident.scope.tr, incident.scope.en) : '—'}</dd>
    <dt>${copy('Başlangıç', 'Started')}</dt><dd>${timestamp(incident.startedAt, true)}</dd>
    <dt>${copy('Son doğrulanmış güncelleme', 'Latest verified update')}</dt><dd>${timestamp(incident.updatedAt, true)}</dd>
    <dt>${copy('Kaynakta bildirilen durum', 'Status reported by source')}</dt><dd>${escape(incident.state)}</dd></dl>` : '';
  return page(route, [tr, en], story.summary.tr, `<div class="article-layout">
    <article class="article-main" data-category="${story.category}">
      <a class="back-link" href="/#latest">${copy('Haber akışına dön', 'Back to news')}</a>
      ${meta(story)}<h1>${copy(tr, en)}</h1>
      ${reviewNotice ? `<p class="status-note">${reviewNotice}</p>` : ''}
      ${story.reviewNote ? `<p class="status-note">${copy(...story.reviewNote)}</p>` : ''}
      ${publication(story)}${story.updatedAt ? `<p class="publication">${copy('Güncellendi', 'Updated')} ${timestamp(story.updatedAt, true)}</p>` : ''}
      <div class="article-summary">${details(story)}</div>
      <figure class="article-cover${cover ? '' : ' is-fallback'}">${storyImage(story, { eager: true, sizes: '(max-width: 760px) 100vw, 850px' }, localReview)}${caption}</figure>
      <div class="article-copy">${paragraphs}${context}${gallery(rest)}</div>
      ${references.length ? `<section class="article-references"><h2>${copy('Kaynaklar','Sources')}</h2><ul>${references.map(ref =>
        `<li><a href="${escape(ref.url)}">${escape(ref.name)}</a>${Number.isFinite(Date.parse(ref.publishedAt)) ? ' · ' + timestamp(ref.publishedAt) : ''}</li>`).join('')}</ul></section>` : ''}
      <div class="article-actions"><a class="action-link" href="${escape(story.sourceUrl)}">${copy('Orijinal kaynağı aç', 'Read the original source')}</a>
        <button class="action-link" type="button" data-share="${url}">${copy('Paylaş', 'Share')}</button>
        <a class="action-link" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}">LinkedIn</a>
        <p class="sr-only" data-share-status role="status"></p>
      </div>
    </article>
    ${related.length ? `<aside class="article-related"><h2>${copy('İlgili haberler', 'Related stories')}</h2>
      ${related.map(item => `<article data-category="${item.category}">${meta(item)}<h3><a href="${reviewRoutes.get(item.id) ?? articleUrl(item)}">${copy(item.title.tr, item.title.en)}</a></h3>${item.origin === 'fixture' ? '' : timestamp(item.publishedAt)}</article>`).join('')}</aside>` : ''}</div>`,
    '', localReview ? '<meta name="robots" content="noindex, nofollow">' : `<meta property="article:published_time" content="${escape(story.publishedAt)}">
    ${cover ? `<meta property="og:image" content="${escape(domain + cover.imageUrl)}">` : ''}`);
}

function projectsPage(root) {
  const { projects } = read(root, 'content/projects.json');
  const cards = projects.map(project => `<article class="project-profile${project.media?.length ? ' project-visual' : ''}">
    <div class="project-content"><span class="eyebrow">${project.status === 'live' ? copy('YAYINDA', 'LIVE') : copy('GELİŞTİRME', 'IN DEVELOPMENT')}</span>
    <h2>${escape(project.name)}</h2><p>${copy(project.description.tr, project.description.en)}</p>
    ${project.capabilities?.length ? `<h3>${copy('Öğrenme alanları', 'Learning areas')}</h3><ul class="project-capabilities">
      ${project.capabilities.map(item => '<li>' + copy(item.tr, item.en) + '</li>').join('')}</ul>` : ''}
    ${project.url === '/loopwords/' || safeUrl(project.url) ? `<a class="action-link" href="${escape(project.url)}">${copy('Uygulamayı aç', 'Open application')}</a>` : ''}</div>
    ${gallery(project)}</article>`).join('');
  return page('/projects/', ['Projeler', 'Projects'], 'LoopWords ve Gubisoft projeleri.', `<section class="page-intro">
    <span class="eyebrow">${copy('ÜRÜN VE GELİŞTİRME', 'PRODUCT & DEVELOPMENT')}</span><h1>${copy('Projeler', 'Projects')}</h1>
    <p>${copy('Yayındaki uygulamalar ve geliştirme aşamasındaki çalışmalar.', 'Live applications and work in development.')}</p></section>
    <div class="project-profiles">${cards}</div>`);
}

function radarPage(root, stories, useLocalStatus) {
  const status = statusEdition(root, useLocalStatus);
  const security = read(root, 'content/security-snapshot.json');
  const recentCves = security.records.filter(row => /^CVE-\d{4}-\d{4,}$/.test(row.id) && row.kev?.added)
    .sort((a,b) => b.kev.added.localeCompare(a.kev.added) || a.id.localeCompare(b.id)).slice(0, 5);
  const groups = [
    ['ai', 'Yapay Zekâ', 'AI', stories.filter(story => story.category === 'ai')],
    ['github', 'GitHub', 'GitHub', stories.filter(story => new URL(story.sourceUrl).hostname === 'github.com')],
    ['cloud', 'Bulut', 'Cloud', stories.filter(story => story.category === 'cloud' || story.category === 'guides')]
  ];
  return page('/radar/', ['Teknoloji Radarı', 'Tech Radar'], 'Kaynağı doğrulanmış servis olayları, CVE, AI, GitHub ve bulut kayıtları.',
    `<section class="page-intro"><h1>${copy('Teknoloji Radarı', 'Tech Radar')}</h1><p>${copy('Resmî sağlayıcı kayıtları ve doğrulanmış yayınlar.', 'Official provider snapshots and verified publications.')}</p></section>
    <nav class="radar-links" aria-label="Radar"><a href="#status">${copy('Sistem Durumu', 'System Status')}</a><a href="#cve">CVE</a>${groups.map(([id, tr, en]) => `<a href="#${id}">${copy(tr, en)}</a>`).join('')}</nav>
    <section id="status" class="radar-status"><h2>${copy('Sistem Durumu', 'System Status')}</h2>
    <p class="status-note" data-status-delivery>${copy('Son yayımlanan anlık görüntü', 'Last published snapshot')}</p>
    <div class="status-grid" data-status-live>${status.providers}</div></section>
    <div class="radar-grid"><section id="cve"><h2>CVE</h2>
    <p>${copy('CISA KEV anlık görüntüsü · En son eklenenler', 'CISA KEV snapshot · Latest additions')}</p>
    ${recentCves.map(row => `<article><h3><a href="/security/cve/${row.id}/">${row.id}</a></h3>
    <p>${escape(row.kev.vendor ?? '')} · ${escape(row.kev.added)}</p></article>`).join('')}
    <a href="/security/kev/">${copy('KEV kataloğunu aç', 'Open KEV catalog')}</a></section>
    ${groups.map(([id, tr, en, entries]) => `<section id="${id}"><h2>${copy(tr, en)}</h2>
    ${entries.length ? entries.map(item => `<article><h3>${link(item, copy(item.title.tr, item.title.en))}</h3>${publication(item)}</article>`).join('')
    : `<p>${copy('Yayımlanmış kayıt yok · editoryal inceleme bekleniyor.', 'No published records · editorial review pending.')}</p>`}</section>`).join('')}</div>`,
    `data-status-expires="${status.expires}"`, '<script type="module" src="/portal/status-live.js"></script>');
}

function videoCard(item) {
  const embed = embedSource(item.videoEmbedUrl);
  const duration = item.durationSeconds == null ? '' : new Date(item.durationSeconds * 1000).toISOString().slice(11, 19).replace(/^00:/, '');
  return `<article class="video-card" id="${item.id}" data-category="${escape(item.category)}">
    <div class="video-frame"><button class="video-load" type="button" data-video="${embed}"
      data-video-title-tr="${escape(item.title.tr)}" data-video-title-en="${escape(item.title.en)}"
      aria-label="${escape('Videoyu yükle: ' + item.title.tr)}">
      ${mediaImage(item.thumbnail)}<span class="video-play-icon" aria-hidden="true">▶</span>
      ${duration ? `<span class="video-duration">${duration}</span>` : ''}</button></div>
    <div class="video-copy"><div class="meta">${copy(...categories[item.category])}</div>
    <h3>${copy(item.title.tr, item.title.en)}</h3>
    <div class="publication"><a href="${escape(item.channelUrl)}">${escape(item.publisher)}</a>${timestamp(item.publishedAt)}</div>
    <a class="video-source" href="${escape(item.sourceUrl)}">${copy('YouTube’da aç', 'Open on YouTube')}</a>
    <small class="video-credit">${copy('Temsili illüstrasyon', 'Editorial illustration')} · ${escape(item.thumbnail.credit)}</small></div></article>`;
}

function videoStrip(videos) {
  if (!videos.length) return '';
  return `<section class="video-section" aria-labelledby="video-heading">
    <div class="section-heading"><h2 id="video-heading">${copy('Teknoloji TV', 'Technology TV')}</h2>
    <a class="radar-jump" href="/videos/">${copy('Tüm videolar', 'All videos')}</a></div>
    <div class="video-grid">${videos.slice(0, 3).map(videoCard).join('')}</div></section>`;
}

function videosPage(videos) {
  return page('/videos/', ['Teknoloji TV', 'Technology TV'], 'Resmî teknoloji kanallarından seçilmiş videolar.',
    `<section class="page-intro"><h1>${copy('Teknoloji TV', 'Technology TV')}</h1>
    <p>${copy('Resmî teknoloji kanallarından sunumlar ve ürün gösterimleri.', 'Keynotes and product demos from official technology channels.')}</p></section>
    <div class="video-grid">${videos.map(videoCard).join('')}</div>`);
}

function radarStrip() {
  const links = [['status', 'Sistem Durumu', 'System Status'], ['github', 'GitHub', 'GitHub'],
    ['ai', 'Yapay Zekâ', 'AI'], ['cve', 'CVE', 'CVE'], ['cloud', 'Bulut', 'Cloud']];
  return `<nav class="home-radar" aria-label="Tech Radar"><a class="home-radar-title" href="/radar/">${copy('Teknoloji Radarı', 'Tech Radar')}</a>
    ${links.map(([hash, tr, en]) => `<a href="/radar/#${hash}">${copy(tr, en)}</a>`).join('')}</nav>`;
}

export function renderPages(root, useLocalStatus = false, catalog, fixtures = []) {
  const stories = [...fixtures, ...approvedNews(root, catalog)];
  const freshness = catalog?.editorialFreshness;
  const date = value => Number.isFinite(Date.parse(value))
    ? '<time datetime="' + new Date(value).toISOString() + '">' + new Date(value).toISOString().slice(0,16).replace('T',' ') + ' UTC</time>'
    : '';
  const sourceCheck = date(freshness?.sourceCheckAt);
  const publicationTime = date(freshness?.publishedAt);
  const freshnessNote = sourceCheck && publicationTime
    ? '<p class="status-note">' + copy('Son yayımlanan edisyondaki kaynak kontrolü', 'Source check for the latest published edition') +
      ' · ' + sourceCheck + '<br>' + copy('Son yayın', 'Last publication') + ' · ' + publicationTime + '</p>'
    : '';
  return new Map([
    ['/index.html', renderPortal(root, useLocalStatus, stories)],
    ['/about.html', replaceHeader(readFileSync(new URL('about.html', root), 'utf8'), '/about.html')],
    ['/contact.html', replaceHeader(readFileSync(new URL('contact.html', root), 'utf8'), '/contact.html')],
    ['/projects/index.html', projectsPage(root)],
    ['/radar/index.html', radarPage(root, stories, useLocalStatus)],
    ['/videos/index.html', videosPage(officialVideos(root))],
    ...renderToolPages(page),
    ...renderSecurity(root,page),
    ['/news/index.html', page('/news/', ['Haber Arşivi', 'News Archive'], 'Teknoloji haberleri arşivi.',
      `<section class="page-intro"><h1>${copy('Haber Arşivi', 'News Archive')}</h1>${freshnessNote}</section>
      <ul>${stories.map(story => `<li>${story.origin === 'fixture' ? copy('Test örneği','Test fixture') : timestamp(story.publishedAt)} · ${copy(...categories[story.category])} · ${link(story, copy(story.title.tr, story.title.en))}</li>`).join('')}</ul>`)],
    ...stories.map(story => [articleUrl(story) + 'index.html', articlePage(story, stories)])
  ]);
}

export function renderReviewPages(root, drafts, editorialIndex = false) {
  const published = approvedNews(root);
  const candidates = drafts.filter(item => /^[a-z0-9-]+$/.test(item.article?.slug ?? ''));
  const reviewRoutes = new Map(candidates.map(({ article }) =>
    [article.id, '/_automation/news/' + article.slug + '/']));
  const related = editorialIndex ? [...candidates.map(item => item.article), ...published] : published;
  const pages = new Map(candidates
    .map(item => {
      const article = item.article;
      const path = '/_automation/news/' + article.slug + '/';
      const html = articlePage(article, related, reviewRoutes)
        .replace('<main id="main" class="wrap editorial-page">',
          '<main id="main" class="wrap editorial-page"><p class="status-note">LOCAL REVIEW ONLY · ' +
          (item.origin === 'fixture' ? 'TEST FIXTURE · YAYIMLANAMAZ' : 'EDITORIAL REVIEW PENDING') + '</p>');
      return [path, html];
    }));
  if (editorialIndex) {
    const path = '/_automation/';
    const videos = officialVideos(root, 'content/video-review.json');
    const news = candidates.length
      ? '<ul>' + candidates.map(({ article }) => '<li><a href="/_automation/news/' + article.slug + '/">' +
        copy(article.title.tr, article.title.en) + '</a></li>').join('') + '</ul>'
      : '<p>' + copy('Groq haber adayı yok.', 'No Groq news candidates.') + '</p>';
    pages.set(path, page(path, ['Editoryal inceleme', 'Editorial review'], 'Local editorial review',
      '<section class="page-intro"><h1>' + copy('Yerel editoryal inceleme', 'Local editorial review') +
      '</h1>' + news + '</section><div class="video-grid">' + videos.map(videoCard).join('') + '</div>'));
  }
  return pages;
}
