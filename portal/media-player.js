export function updateVideoLabels(language) {
  for (const button of document.querySelectorAll('button[data-video]')) {
    const title = language === 'en' ? button.dataset.videoTitleEn : button.dataset.videoTitleTr;
    button.setAttribute('aria-label', (language === 'en' ? 'Load video: ' : 'Videoyu yükle: ') + title);
  }
}

for (const button of document.querySelectorAll('button[data-video]')) {
  button.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.title = document.documentElement.lang === 'en' ? button.dataset.videoTitleEn : button.dataset.videoTitleTr;
    frame.src = button.dataset.video;
    frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
    frame.referrerPolicy = 'origin';
    frame.allowFullscreen = true;
    button.replaceWith(frame);
    frame.focus();
  });
}
