(() => {
  const root = document.documentElement;
  const set = (theme) => {
    root.dataset.theme = theme;
    document.querySelector('meta[name="color-scheme"]').content = theme;
  };
  try { if (localStorage.getItem('portal-theme') === 'light') set('light'); } catch {}
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('[data-legacy-theme]');
    if (!button) return;
    const sync = () => {
      button.textContent = root.dataset.theme === 'dark' ? '☀' : '☾';
      button.setAttribute('aria-pressed', String(root.dataset.theme === 'light'));
    };
    button.addEventListener('click', () => {
      const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      set(theme);
      try { localStorage.setItem('portal-theme', theme); } catch {}
      sync();
    });
    sync();
  }, {once:true});
})();
