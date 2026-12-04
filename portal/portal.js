const doc = document.documentElement;
const themeButton = document.querySelector('#theme');
const languageButton = document.querySelector('#language');
const searchButton = document.querySelector('#open-search');
const searchDialog = document.querySelector('#search-dialog');
const storyDialog = document.querySelector('#story-dialog');
const searchInput = document.querySelector('#search-input');
const searchResults = document.querySelector('#search-results');
const filters = Array.from(document.querySelectorAll('.filters button'));
const cards = Array.from(document.querySelectorAll('.news-card'));
const newsSort = document.querySelector('#news-sort');
const stories = new Map(cards.map(card => [card.id.slice(6), card]));
const localized = document.querySelectorAll('[data-tr][data-en]');
const preferredTheme = matchMedia('(prefers-color-scheme: light)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const headlineTrack = document.querySelector('.headline-track');
const headlines = headlineTrack.closest('.headlines');
const slides = Array.from(headlineTrack.children);
const headlineControls = document.querySelector('.headline-controls');
const headlineIndex = document.querySelector('.headline-index');
const headlineButtons = Array.from(headlineControls.querySelectorAll('[data-direction]'));
const headlinePlay = headlineControls.querySelector('.headline-play');

function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    return null;
  }
}

let language = preference('portal-language') === 'en' ? 'en' : 'tr';
let category = 'all';
let storyOpener;
let activeHeadline = 0;
let manuallyPaused = false;
let hovering = false;
let autoTimer;

function translate(tr, en) {
  return language === 'en' ? en : tr;
}

function filterCards() {
  filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === category)));
  cards.forEach(card => { card.hidden = category !== 'all' && category !== card.dataset.category; });
  const count = cards.filter(card => !card.hidden).length;
  document.querySelector('#no-results').hidden = count !== 0;
  document.querySelector('#result-count').textContent = translate(count + ' sonuç', count + ' results');
}

function sortCards() {
  const ordered = [...cards].sort((a, b) => {
    const date = Number(b.dataset.published) - Number(a.dataset.published);
    const priority = Number(b.dataset.priority) - Number(a.dataset.priority);
    return newsSort.value === 'priority' ? priority || date : date;
  });
  document.querySelector('.news-grid').append(...ordered);
}

function updateHeadline(index) {
  activeHeadline = index;
  slides.forEach((slide, position) => {
    slide.inert = position !== index;
    slide.toggleAttribute('data-active', position === index);
  });
  headlineIndex.textContent = (index + 1) + ' / ' + slides.length;
  headlineButtons[0].setAttribute('aria-disabled', String(index === 0));
  headlineButtons[1].setAttribute('aria-disabled', String(index === slides.length - 1));
}

function moveHeadline(index) {
  const target = Math.min(slides.length - 1, Math.max(0, index));
  headlineTrack.scrollLeft = target * headlineTrack.clientWidth;
  updateHeadline(target);
}

function scheduleHeadline() {
  clearTimeout(autoTimer);
  headlinePlay.disabled = reducedMotion.matches;
  headlinePlay.textContent = reducedMotion.matches
    ? translate('Azaltılmış hareket', 'Reduced motion')
    : (manuallyPaused ? translate('Sürdür', 'Resume') : translate('Duraklat', 'Pause'));
  const running = slides.length > 1 && !manuallyPaused && !hovering &&
    !headlines.contains(document.activeElement) && !document.hidden && !reducedMotion.matches;
  headlineIndex.setAttribute('aria-live', running ? 'off' : 'polite');
  if (running) autoTimer = setTimeout(() => {
    moveHeadline((activeHeadline + 1) % slides.length);
    scheduleHeadline();
  }, 8000);
}

function pauseHeadline() {
  manuallyPaused = true;
  scheduleHeadline();
}

headlineControls.hidden = slides.length < 2;
updateHeadline(0);
headlineButtons.forEach(button => button.addEventListener('click', () => {
  pauseHeadline();
  moveHeadline(activeHeadline + Number(button.dataset.direction));
}));
headlinePlay.addEventListener('click', () => {
  manuallyPaused = !manuallyPaused;
  scheduleHeadline();
});
headlines.addEventListener('pointerenter', event => {
  if (event.pointerType === 'mouse') { hovering = true; scheduleHeadline(); }
});
headlines.addEventListener('pointerleave', event => {
  if (event.pointerType === 'mouse') { hovering = false; scheduleHeadline(); }
});
headlines.addEventListener('focusin', scheduleHeadline);
headlines.addEventListener('focusout', () => queueMicrotask(scheduleHeadline));
document.addEventListener('visibilitychange', scheduleHeadline);
reducedMotion.addEventListener('change', scheduleHeadline);
headlineTrack.addEventListener('pointerdown', pauseHeadline);
headlineTrack.addEventListener('wheel', event => {
  if (event.deltaX || event.shiftKey) pauseHeadline();
}, { passive: true });
headlineTrack.addEventListener('keydown', event => {
  if (event.target !== headlineTrack) return;
  const targets = { ArrowLeft: activeHeadline - 1, ArrowRight: activeHeadline + 1, Home: 0, End: slides.length - 1 };
  if (!Object.hasOwn(targets, event.key)) return;
  event.preventDefault();
  pauseHeadline();
  moveHeadline(targets[event.key]);
});
headlineTrack.addEventListener('scroll', () => {
  const index = Math.min(slides.length - 1, Math.max(0, Math.round(headlineTrack.scrollLeft / headlineTrack.clientWidth)));
  if (index !== activeHeadline) updateHeadline(index);
}, { passive: true });
newsSort.addEventListener('change', sortCards);

function setTheme(theme) {
  doc.dataset.theme = theme;
  themeButton.firstElementChild.textContent = theme === 'dark' ? '☼' : '☾';
  themeButton.setAttribute('aria-pressed', String(theme === 'light'));
}

function setLanguage(value) {
  language = value;
  doc.lang = value;
  localized.forEach(element => { element.textContent = element.dataset[value]; });
  languageButton.textContent = translate('EN', 'TR');
  languageButton.lang = translate('en', 'tr');
  languageButton.setAttribute('aria-label', translate('Switch to English', 'Türkçeye geç'));
  document.title = translate('Teknoloji Gündemi | Erdoğan Özdemir', 'Technology Briefing | Erdoğan Özdemir');
  searchButton.title = translate('Ara', 'Search');
  searchButton.setAttribute('aria-label', searchButton.title);
  themeButton.title = translate('Temayı değiştir', 'Toggle theme');
  themeButton.setAttribute('aria-label', themeButton.title);
  searchInput.placeholder = translate('Konu, kategori veya anahtar kelime', 'Topic, category or keyword');
  document.querySelectorAll('.close-dialog').forEach(button => button.setAttribute('aria-label', translate('Kapat', 'Close')));
  const labels = [
    ['.site-nav', 'Ana menü', 'Main navigation'],
    ['.bulletin', 'Son dakika', 'Breaking news'],
    ['.headline-track', 'Manşetler', 'Headlines'],
    ['.headline-controls button:first-child', 'Önceki manşet', 'Previous headline'],
    ['.headline-controls [data-direction="1"]', 'Sonraki manşet', 'Next headline'],
    ['.lead', 'Öne çıkan haberler', 'Featured stories'],
    ['.filters', 'Kategoriler', 'Categories'],
    ['.footer-inner nav', 'Alt menü', 'Footer navigation']
  ];
  labels.forEach(([selector, tr, en]) => document.querySelector(selector).setAttribute('aria-label', translate(tr, en)));
  filterCards();
  scheduleHeadline();
}

function normalize(value) {
  return value.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('ı', 'i');
}

function updateSearch() {
  const query = normalize(searchInput.value.trim());
  const matches = cards.filter(card => {
    const translations = Array.from(card.querySelectorAll('[data-tr][data-en]'))
      .flatMap(element => [element.dataset.tr, element.dataset.en]).join(' ');
    return normalize(card.textContent + ' ' + translations).includes(query);
  });
  const links = matches.map(card => {
    const anchor = document.createElement('a');
    anchor.href = '#' + card.id;
    anchor.dataset.story = card.id.slice(6);
    anchor.textContent = card.querySelector('h3 span').textContent;
    return anchor;
  });
  searchResults.replaceChildren(...links);
  if (!links.length) searchResults.textContent = translate('Sonuç bulunamadı.', 'No results found.');
}

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('a[data-story]');
  if (!trigger || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const story = stories.get(trigger.dataset.story);
  if (!story) return;
  event.preventDefault();
  storyOpener = searchDialog.open ? searchButton : trigger;
  if (searchDialog.open) searchDialog.close();
  const title = document.querySelector('#story-title');
  const headline = story.querySelector('h3 span');
  title.textContent = headline.textContent;
  title.lang = headline.lang || language;
  const summary = document.querySelector('#story-summary');
  const storySummary = story.querySelector('.card-copy > p[data-tr]');
  summary.textContent = storySummary?.textContent ?? '';
  summary.hidden = !storySummary;
  const publication = document.querySelector('#story-publication');
  const source = story.querySelector('[data-story-source]');
  const facts = story.querySelector('.security-facts');
  publication.hidden = !source;
  publication.replaceChildren();
  if (source) {
    const original = source.cloneNode(true);
    original.textContent = translate('Kaynağı aç', 'Read the original') + ' · ' + source.textContent;
    publication.append(original, story.querySelector('time').cloneNode(true));
    if (facts) publication.append(facts.textContent);
  }
  storyDialog.showModal();
});

storyDialog.addEventListener('close', () => storyOpener?.focus());
document.querySelectorAll('.close-dialog').forEach(button =>
  button.addEventListener('click', () => button.closest('dialog').close()));
searchButton.addEventListener('click', () => {
  searchInput.value = '';
  updateSearch();
  searchDialog.showModal();
});
searchInput.addEventListener('input', updateSearch);
document.querySelector('#search-form').addEventListener('submit', event => event.preventDefault());
filters.forEach(button => button.addEventListener('click', () => {
  category = button.dataset.category;
  filterCards();
}));
themeButton.addEventListener('click', () => {
  const next = doc.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(next);
  preference('portal-theme', next);
});
preferredTheme.addEventListener('change', () => {
  if (!preference('portal-theme')) setTheme(preferredTheme.matches ? 'light' : 'dark');
});
languageButton.addEventListener('click', () => {
  setLanguage(translate('en', 'tr'));
  preference('portal-language', language);
});
setTheme(preference('portal-theme') || (preferredTheme.matches ? 'light' : 'dark'));
setLanguage(language);

function expireStatus() {
  document.querySelector('.bulletin').hidden = true;
  document.querySelectorAll('[data-status-fresh]').forEach(label => { label.hidden = true; });
  document.querySelectorAll('[data-status-stale]').forEach(label => { label.hidden = false; });
}
const statusLifetime = Number(document.body.dataset.statusExpires) - Date.now();
if (statusLifetime > 0 && statusLifetime <= 3600000) setTimeout(expireStatus, statusLifetime);
else expireStatus();
