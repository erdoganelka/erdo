const button = document.querySelector('#portal-menu-toggle');
const nav = document.querySelector('#portal-navigation');
if (button && nav) {
  const mobile = matchMedia('(max-width: 900px)');
  nav.closest('.masthead').classList.add('has-mobile-menu');

  function setOpen(open, restoreFocus = false) {
    button.setAttribute('aria-expanded', String(open));
    nav.hidden = mobile.matches && !open;
    if (restoreFocus) button.focus();
  }

  button.addEventListener('click', () => setOpen(button.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobile.matches && button.getAttribute('aria-expanded') === 'true') {
      event.preventDefault();
      setOpen(false, true);
    }
  });
  nav.addEventListener('click', event => {
    if (mobile.matches && event.target.closest('a')) setOpen(false);
  });
  mobile.addEventListener('change', () => setOpen(false, mobile.matches && nav.contains(document.activeElement)));
  const updateLabel = () => nav.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Main navigation' : 'Ana menü');
  new MutationObserver(updateLabel).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  updateLabel();
  setOpen(false);
}
