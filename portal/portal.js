import './navigation.js';
import { updateVideoLabels } from './media-player.js';

const doc = document.documentElement;
const themeButton = document.querySelector('#theme');
const languageButton = document.querySelector('#language');
const searchButton = document.querySelector('#open-search');
const searchDialog = document.querySelector('#search-dialog');
const searchInput = document.querySelector('#search-input');
const searchResults = document.querySelector('#search-results');
const filters = Array.from(document.querySelectorAll('.filters button'));
const cards = Array.from(document.querySelectorAll('.news-card'));
const newsSort = document.querySelector('#news-sort');
const localized = document.querySelectorAll('[data-tr][data-en]');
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
function translate(tr, en) {
  return language === 'en' ? en : tr;
}

function filterCards() {
  filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === category)));
  cards.forEach(card => { card.hidden = category === 'all' ? card.hasAttribute('data-surfaced') : category !== card.dataset.category; });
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

newsSort.addEventListener('change', sortCards);

function setTheme(theme) {
  doc.dataset.theme = theme;
  themeButton.firstElementChild.textContent = theme === 'dark' ? '☼' : '☾';
  themeButton.setAttribute('aria-pressed', String(theme === 'light'));
}

function setLanguage(value) {
  language = value;
  doc.lang = value;
  updateVideoLabels(value);
  localized.forEach(element => { element.textContent = element.dataset[value]; });
  languageButton.textContent = translate('EN', 'TR');
  languageButton.lang = translate('en', 'tr');
  languageButton.setAttribute('aria-label', translate('Switch to English', 'Türkçeye geç'));
  document.title = translate('Teknoloji Gündemi | Erdogan Ozdemir', 'Technology Briefing | Erdogan Ozdemir');
  searchButton.title = translate('Ara', 'Search');
  searchButton.setAttribute('aria-label', searchButton.title);
  themeButton.title = translate('Temayı değiştir', 'Toggle theme');
  themeButton.setAttribute('aria-label', themeButton.title);
  searchInput.placeholder = translate('Konu, kategori veya anahtar kelime', 'Topic, category or keyword');
  document.querySelectorAll('.close-dialog').forEach(button => button.setAttribute('aria-label', translate('Kapat', 'Close')));
  const labels = [
    ['.site-nav', 'Ana menü', 'Main navigation'],
    ['.bulletin', 'Son dakika', 'Breaking news'],
    ['.filters', 'Kategoriler', 'Categories'],
    ['.footer-inner nav', 'Alt menü', 'Footer navigation']
  ];
  labels.forEach(([selector, tr, en]) => document.querySelector(selector).setAttribute('aria-label', translate(tr, en)));
  document.querySelectorAll("[data-alt-tr]").forEach(image => { image.alt = image.dataset[value === "en" ? "altEn" : "altTr"]; });
  filterCards();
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
    anchor.href = card.querySelector("h3 a").href;
    anchor.textContent = card.querySelector('h3 span').textContent;
    return anchor;
  });
  searchResults.replaceChildren(...links);
  if (!links.length) searchResults.textContent = translate('Sonuç bulunamadı.', 'No results found.');
}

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
languageButton.addEventListener('click', () => {
  setLanguage(translate('en', 'tr'));
  preference('portal-language', language);
});
setTheme(doc.dataset.theme === 'light' ? 'light' : 'dark');
setLanguage(language);

function expireStatus() {
  document.querySelector('.bulletin').hidden = true;
  document.querySelectorAll('[data-status-fresh]').forEach(label => { label.hidden = true; });
  document.querySelectorAll('[data-status-stale]').forEach(label => { label.hidden = false; });
}
const statusLifetime = Number(document.body.dataset.statusExpires) - Date.now();
if (statusLifetime > 0 && statusLifetime <= 3600000) setTimeout(expireStatus, statusLifetime);
else expireStatus();
