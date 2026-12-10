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
  const filter = document.querySelector('[data-provider-filter]');
  const selection = filter?.querySelector('select');
  const identity = ['CF','GH','GC'];
  const health=document.querySelector('[data-provider-health]');
  const feed=document.querySelector('[data-radar-feed]');
  const healthCounts=document.querySelector('[data-health-counts]');
  const healthRing=document.querySelector('[data-health-ring]');
  const ttl = 15 * 60_000;
  let snapshot;
  let networkFailed = false;
  let previewSnapshot = false;

  function applyProvider() {
    if(!selection) return;
    for(const card of grid.querySelectorAll('[data-status-provider]')){
      card.hidden=selection.value!=='all'&&selection.value!==card.dataset.statusProvider;
      if(!card.hidden&&selection.value!=='all'&&card.querySelector('details'))card.querySelector('details').open=true;
    }
    grid.toggleAttribute('data-single-provider',selection.value!=='all');
  }
  selection?.addEventListener('change',applyProvider);

  function render() {
    const lang = document.documentElement.lang === 'en' ? 'en' : 'tr';
    const t = (tr,en) => lang === 'tr' ? tr : en;
    const format = value => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat(lang, {
      dateStyle:'medium', timeStyle:'short', timeZone:'UTC'
    }).format(new Date(value))+' UTC' : '—';
    if (note) note.textContent = previewSnapshot
      ? t('Yerel önizleme · Yayımlanan son anlık görüntü', 'Local preview · Last published snapshot')
      : networkFailed
      ? t('Canlı veri alınamadı. Son kayıt gösteriliyor.', 'Live data unavailable. Showing the last snapshot.')
      : t('Durum sayfa açıldığında ve sayfa açıkken 15 dakikada bir kontrol edilir.',
        'Status is checked on page load and every 15 minutes while the page is open.');
    if (!snapshot) return;
    const expanded = new Set([...grid.querySelectorAll('.radar-history[open]')]
      .map(details=>details.closest('.status-provider').querySelector('h3 a').textContent));
    grid.replaceChildren(...[...providerLinks].map(([name,url],index)=>{
      const row = snapshot.results.find(result => result.source===name);
      const incidents = row?.ok ? row.incidents : row?.lastKnown?.incidents ?? [];
      const attempt = row && (row.checkedAt ?? snapshot.checkedAt);
      const success = row?.ok ? attempt : row?.lastKnown?.checkedAt;
      const state = !attempt ? t('Kaynak henüz kontrol edilmedi','Source not checked yet')
        : !row.ok ? t('Veri alınamadı','Source unavailable')
        : networkFailed || previewSnapshot || Date.now()-Date.parse(success)>ttl ? t('Anlık görüntü','Snapshot only')
        : incidents.some(item=>!item.incident.resolved) ? t('Aktif olay var','Active incident')
        : t('Aktif olay yok','No active incident');
      const card = element('article',null,'status-provider');
      card.dataset.statusProvider=name;
      card.dataset.sourceKey=identity[index];
      const heading = element('h3');
      const link = element('a',name);link.href=url;heading.append(link);
      const badge=element('p',state,'status-note status-state');
      const current=attempt && row.ok && !networkFailed && !previewSnapshot && Date.now()-Date.parse(success)<=ttl;
      badge.dataset.state=current?(incidents.some(item=>!item.incident.resolved)?'incident':'ok'):attempt&&row?.ok?'stale':'unavailable';
      const label=element('span',identity[index],'status-monogram');
      label.setAttribute('aria-hidden','true');
      const headingGroup=element('div',null,'status-heading');
      headingGroup.append(label,heading,badge);
      card.append(headingGroup);
      const dates = element('p',null,'status-note');
      dates.append(t('Son başarılı kontrol','Last successful check')+' · '+format(success),
        element('br'),t('Son kontrol denemesi','Last attempted check')+' · '+format(attempt));
      card.append(dates);
      const history=element('details',null,'radar-history');
      history.append(element('summary',t('Olay kayıtları','Incident history')));
      for (const story of [...incidents].sort((a,b)=>Date.parse(b.incident.updatedAt)-Date.parse(a.incident.updatedAt))) {
        if (!/^[a-z0-9-]+$/i.test(story.id)) continue;
        const official = new URL(story.sourceUrl);
        if (official.protocol!=='https:' || official.username || official.password ||
          ![new URL(url).hostname,'stspg.io'].includes(official.hostname)) continue;
        const incident = element('div',null,'incident');incident.id='status-'+story.id;
        const title = element('h4');
        const storyLink = element('a',story.title.en);storyLink.href=official.href;storyLink.lang='en';title.append(storyLink);
        const {startedAt,updatedAt,resolvedAt,services,resolved} = story.incident;
        const timeline=element('ol',null,'incident-timeline');
        const events=[[t('Başlangıç','Started'),startedAt],
          [t('Son güncelleme','Last updated'),updatedAt],[t('Çözülme','Resolved'),resolvedAt]]
          .filter(([,value])=>Number.isFinite(Date.parse(value)))
          .sort((a,b)=>Date.parse(a[1])-Date.parse(b[1]));
        for(const [label,value] of events) {
          const step=element('li');
          const moment=element('time',format(value));moment.dateTime=value;
          step.append(element('span',label),moment);
          timeline.append(step);
        }
        incident.append(title,element('p',t('Özgün kaynak başlığı · İngilizce','Original source title · English'),'source-language'),
          element('p',services.length ? services.join(', ') : t('Etkilenen servis belirtilmedi','Affected service unspecified')),
          element('p',resolved ? t('Çözüldü','Resolved') : t('Son kayıtta açık','Open at last check')),
          timeline);
        history.append(incident);
      }
      if(history.childElementCount>1) {
        history.open = expanded.has(name) || [...history.children].some(item=>item.id && location.hash==='#'+item.id);
        card.append(history);
      }
      return card;
    }));
    if(filter)filter.hidden=false;
    applyProvider();
    if(health) {
      health.replaceChildren(...[...grid.querySelectorAll('.status-provider')].map(card=>{
        const item=element('li');
        const state=card.querySelector('.status-state');
        item.append(element('span',card.dataset.sourceKey,'status-monogram'),element('span',state.textContent));
        if(state.dataset.state)item.dataset.state=state.dataset.state;
        return item;
      }));
    }
    if(healthCounts&&healthRing){
      const states=[['ok','#38cfa9',t('Açık olay yok','No active incident')],['incident','#ee6873',t('Açık olay','Active incident')],
        ['stale','#dfa662',t('Eski kayıt','Stale')],['unavailable','#708393',t('Veri yok','Unavailable')]];
      const badges=[...grid.querySelectorAll('.status-state')];
      let offset=0;
      const segments=[];
      healthCounts.replaceChildren(...states.map(([key,color,label])=>{
        const count=badges.filter(badge=>badge.dataset.state===key).length;
        const until=offset+100*count/Math.max(1,badges.length);
        if(count)segments.push(color+' '+offset+'% '+until+'%');
        offset=until;
        const item=element('li');
        const bullet=element('i');bullet.style.backgroundColor=color;
        item.append(bullet,element('span',label),element('strong',String(count)));
        return item;
      }));
      if(segments.length)healthRing.style.background='conic-gradient('+segments.join(',')+')';
    }
    if(feed) {
      const incidents=[...grid.querySelectorAll('.incident')].map(incident=>{
        const times=[...incident.querySelectorAll('time')];
        return {incident,time:times.at(-1)};
      }).filter(row=>row.time).sort((a,b)=>b.time.dateTime.localeCompare(a.time.dateTime)).slice(0,4);
      feed.replaceChildren(...incidents.map(({incident,time})=>{
        const item=element('li');
        const title=incident.querySelector('h4 a');
        item.append(time.cloneNode(true),title.cloneNode(true));
        return item;
      }));
    }
  }
  async function refresh() {
    try {
      const response = await fetch('/api/system-status',{signal:AbortSignal.timeout(9000)});
      if (!response.ok) throw Error('Status unavailable');
      const data = await response.json();
      if (!Array.isArray(data.results)) throw Error('Invalid status response');
      snapshot = data;
      previewSnapshot = response.headers.get('X-Status-Cache') === 'preview-snapshot';
      networkFailed = false;
    } catch { networkFailed = true; }
    render();
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  refresh();
  setInterval(()=>{if (!document.hidden) refresh();},ttl);
}
