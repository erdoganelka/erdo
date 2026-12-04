import { readFileSync } from 'node:fs';

const categories = {
  all: ['Tümü', 'All'],
  ai: ['Yapay Zekâ', 'AI'],
  security: ['Siber Güvenlik', 'Cybersecurity'],
  cloud: ['Cloud & Altyapı', 'Cloud & Infrastructure'],
  oss: ['Açık Kaynak', 'Open Source'],
  guides: ['Teknik Rehberler', 'Technical Guides']
};

const escape = (value) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

function localized(tr, en) {
  return `data-tr="${escape(tr)}" data-en="${escape(en)}"`;
}

function image(story, featured = false) {
  return `<img src="/portal/${story.image}.jpg" alt="" ${featured ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
}

function meta(story) {
  const [tr, en] = categories[story.category];
  return `<div class="meta"><span class="badge">DEMO</span><span ${localized(tr, en)}>${escape(tr)}</span></div>`;
}

function title(story) {
  const {tr, en} = story.title;
  return `<span ${localized(tr, en)}>${escape(tr)}</span>`;
}

function summary(story) {
  const {tr, en} = story.summary;
  return `<p ${localized(tr, en)}>${escape(tr)}</p>`;
}

function link(story, label) {
  return `<a href="#story-${story.id}" data-story="${story.id}">${label}</a>`;
}

export function renderPortal(root) {
  const stories = JSON.parse(readFileSync(new URL('portal/stories.json', root), 'utf8'));
  const [featured, ...latest] = stories;
  for (const story of stories) {
    if (story.status !== 'demo' || !/^[a-z0-9-]+$/.test(story.id) ||
        !['hero', 'security', 'cloud', 'open'].includes(story.image) ||
        !Object.hasOwn(categories, story.category) || story.category === 'all') {
      throw new Error('Invalid portal demo story.');
    }
  }
  const featuredHtml = `<article class="feature"><picture>${image(featured, true)}</picture><div class="feature-content">${meta(featured)}
    <h2>${title(featured)}</h2>${summary(featured)}
    <div class="story-link">${link(featured, '<span data-tr="Haberi incele" data-en="Read the story">Haberi incele</span>')}</div>
    </div></article>`;
  const brief = `<aside class="brief"><span class="eyebrow" data-tr="GÜNDEM" data-en="BRIEFING">GÜNDEM</span><h2 data-tr="Son Gelişmeler" data-en="Latest Updates">Son Gelişmeler</h2><div class="brief-list">${latest.slice(0, 3).map((story) =>
    `<article class="brief-card">${image(story)}<div>${meta(story)}<h3>${link(story, title(story))}</h3></div></article>`).join('')}</div></aside>`;
  const ticker = latest.slice(0, 3).map((story) => link(story, '<b>DEMO</b>' + title(story))).join('');
  const filters = Object.entries(categories).map(([id, [tr, en]]) =>
    `<button type="button" data-category="${id}" aria-pressed="${id === 'all'}" ${localized(tr, en)}>${escape(tr)}</button>`).join('');
  const cards = stories.map((story) => `<article class="news-card" id="story-${story.id}" data-category="${story.category}">${image(story)}
    <div class="card-copy">${meta(story)}<h3>${title(story)}</h3>${summary(story)}
    <div class="story-link">${link(story, '<span data-tr="Haberi incele" data-en="Read the story">Haberi incele</span>')}</div></div></article>`).join('');
  const sections = {featured: featuredHtml, brief, ticker, filters, cards};
  return readFileSync(new URL('index.html', root), 'utf8').replace(/<!-- (featured|brief|ticker|filters|cards) -->/g,
    (_, section) => sections[section]);
}
