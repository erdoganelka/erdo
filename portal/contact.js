import './navigation.js';
import { updateVideoLabels } from './media-player.js';

const root = document.documentElement;
const themeButton = document.querySelector('#theme');
const languageButton = document.querySelector('#language');
const preferredTheme = matchMedia('(prefers-color-scheme: light)');
const turkishTitle = document.title;
const translations = Array.from(document.querySelectorAll('[data-en]'), element => [element, element.textContent]);

function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    return null;
  }
}

function setTheme(theme) {
  root.dataset.theme = theme;
  if (themeButton) {
    themeButton.firstElementChild.textContent = theme === 'light' ? '☾' : '☼';
    themeButton.setAttribute('aria-pressed', String(theme === 'light'));
  }
}

function setLanguage(language) {
  const english = language === 'en';
  root.lang = language;
  updateVideoLabels(language);
  document.title = english ? document.body.dataset.titleEn : turkishTitle;
  document.querySelector('.site-nav').setAttribute('aria-label', english ? 'Main navigation' : 'Ana menü');
  for (const [element, turkish] of translations) {
    element.textContent = english ? element.dataset.en : turkish;
  }
  document.querySelectorAll('[data-alt-tr]').forEach(image => {
    image.alt = english ? image.dataset.altEn : image.dataset.altTr;
  });
  if (languageButton) {
    languageButton.textContent = english ? 'TR' : 'EN';
    languageButton.lang = english ? 'tr' : 'en';
    languageButton.setAttribute('aria-label', english ? 'Türkçeye geç' : 'Switch to English');
  }
  if (themeButton) {
    themeButton.title = english ? 'Toggle theme' : 'Temayı değiştir';
    themeButton.setAttribute('aria-label', themeButton.title);
  }
}

themeButton?.addEventListener('click', () => {
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(theme);
  preference('portal-theme', theme);
});
languageButton?.addEventListener('click', () => {
  const language = root.lang === 'tr' ? 'en' : 'tr';
  setLanguage(language);
  preference('portal-language', language);
});
preferredTheme.addEventListener('change', () => {
  if (!preference('portal-theme')) setTheme(preferredTheme.matches ? 'light' : 'dark');
});
setTheme(preference('portal-theme') || (preferredTheme.matches ? 'light' : 'dark'));
setLanguage(preference('portal-language') === 'en' ? 'en' : 'tr');

for (const button of document.querySelectorAll('[data-share]')) {
  button.addEventListener('click', async () => {
    const url = button.dataset.share;
    const status = button.parentElement.querySelector('[data-share-status]');
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        status.textContent = root.lang === 'en' ? 'Link copied.' : 'Bağlantı kopyalandı.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = root.lang === 'en' ? 'Sharing unavailable.' : 'Paylaşım kullanılamıyor.';
    }
  });
}

if (document.body.dataset.statusExpires) {
  const expire = () => {
    document.querySelectorAll('[data-status-fresh]').forEach(label => { label.hidden = true; });
    document.querySelectorAll('[data-status-stale]').forEach(label => { label.hidden = false; });
  };
  const remaining = Number(document.body.dataset.statusExpires) - Date.now();
  if (remaining > 0 && remaining <= 3600000) setTimeout(expire, remaining);
  else expire();
}
