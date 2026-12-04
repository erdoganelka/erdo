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
const stories = new Map(cards.map(card => [card.id.slice(6), card]));
const localized = document.querySelectorAll('[data-tr][data-en]');
const preferredTheme = matchMedia('(prefers-color-scheme: light)');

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
    ['.bulletin', 'Son gelişmeler', 'Latest updates'],
    ['.lead', 'Öne çıkan DEMO içerik', 'Featured DEMO content'],
    ['.filters', 'Kategoriler', 'Categories'],
    ['.footer-inner nav', 'Alt menü', 'Footer navigation']
  ];
  labels.forEach(([selector, tr, en]) => document.querySelector(selector).setAttribute('aria-label', translate(tr, en)));
  filterCards();
}

function normalize(value) {
  return value.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('ı', 'i');
}

function updateSearch() {
  const query = normalize(searchInput.value.trim());
  const matches = cards.filter(card => {
    const text = Array.from(card.querySelectorAll('[data-tr][data-en]'))
      .flatMap(element => [element.dataset.tr, element.dataset.en]).join(' ');
    return normalize(text).includes(query);
  });
  const links = matches.map(card => {
    const anchor = document.createElement('a');
    anchor.href = '#' + card.id;
    anchor.dataset.story = card.id.slice(6);
    anchor.textContent = 'DEMO · ' + card.querySelector('h3 span').textContent;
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
  document.querySelector('#story-title').textContent = story.querySelector('h3 span').textContent;
  document.querySelector('#story-summary').textContent = story.querySelector('.card-copy p').textContent;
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
