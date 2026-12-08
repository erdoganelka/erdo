const grid = document.querySelector('[data-status-live]');
if (grid) {
  const note = document.querySelector('[data-status-delivery]');
  const element = (tag, text, css) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (css) node.className = css;
    return node;
  };
  const providerLinks = new Map([...grid.querySelectorAll('.status-provider h3 a')].map(a=>[a.textContent,a.href]));
  const ttl = 15 * 60_000;
  let snapshot;
  let networkFailed = false;

  function render() {
    const lang = document.documentElement.lang === 'en' ? 'en' : 'tr';
    const t = (tr,en) => lang === 'tr' ? tr : en;
    const format = value => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat(lang, {
      dateStyle:'medium', timeStyle:'short', timeZone:'UTC'
    }).format(new Date(value))+' UTC' : '—';
    if (note) note.textContent = networkFailed
      ? t('Canlı veri alınamadı. Son kayıt gösteriliyor.', 'Live data unavailable. Showing the last snapshot.')
      : t('Durum sayfa açıldığında ve sayfa açıkken 15 dakikada bir kontrol edilir.',
        'Status is checked on page load and every 15 minutes while the page is open.');
    if (!snapshot) return;
    grid.replaceChildren(...[...providerLinks].map(([name,url])=>{
      const row = snapshot.results.find(result => result.source===name);
      const incidents = row?.ok ? row.incidents : row?.lastKnown?.incidents ?? [];
      const success = row?.ok ? row.checkedAt : row?.lastKnown?.checkedAt;
      const state = !row?.checkedAt ? t('Kaynak henüz kontrol edilmedi','Source not checked yet')
        : !row.ok ? t('Veri alınamadı','Source unavailable')
        : networkFailed || Date.now()-Date.parse(success)>ttl ? t('Veri güncel değil','Snapshot is stale')
        : incidents.some(item=>!item.incident.resolved) ? t('Aktif olay var','Active incident')
        : t('Aktif olay yok','No active incident');
      const card = element('article',null,'status-provider');
      const heading = element('h3');
      const link = element('a',name);link.href=url;heading.append(link);
      card.append(heading,element('p',state,'status-note'));
      const dates = element('p',null,'status-note');
      dates.append(t('Son başarılı kontrol','Last successful check')+' · '+format(success),
        element('br'),t('Son kontrol denemesi','Last attempted check')+' · '+format(row?.checkedAt));
      card.append(dates);
      for (const story of incidents) {
        if (!/^[a-z0-9-]+$/i.test(story.id)) continue;
        const official = new URL(story.sourceUrl);
        if (official.protocol!=='https:' || official.username || official.password ||
          ![new URL(url).hostname,'stspg.io'].includes(official.hostname)) continue;
        const incident = element('div',null,'incident');incident.id='status-'+story.id;
        const title = element('h4');
        const storyLink = element('a',story.title.en);storyLink.href=official.href;storyLink.lang='en';title.append(storyLink);
        const {startedAt,updatedAt,resolvedAt,services,resolved} = story.incident;
        incident.append(title,element('p',t('Özgün kaynak başlığı · İngilizce','Original source title · English'),'source-language'),
          element('p',services.length ? services.join(', ') : t('Etkilenen servis belirtilmedi','Affected service unspecified')),
          element('p',resolved ? t('Çözüldü','Resolved') : t('Son kayıtta açık','Open at last check')),
          element('p',t('Başlangıç','Started')+' · '+format(startedAt)+' · '+t('Son güncelleme','Last updated')+' · '+format(updatedAt)
            +(resolvedAt?' · '+t('Çözülme','Resolved at')+' · '+format(resolvedAt):'')));
        card.append(incident);
      }
      return card;
    }));
  }
  async function refresh() {
    try {
      const response = await fetch('/api/system-status',{signal:AbortSignal.timeout(9000)});
      if (!response.ok) throw Error('Status unavailable');
      const data = await response.json();
      if (!Array.isArray(data.results)) throw Error('Invalid status response');
      snapshot = data;
      networkFailed = false;
    } catch { networkFailed = true; }
    render();
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  refresh();
  setInterval(()=>{if (!document.hidden) refresh();},ttl);
}
