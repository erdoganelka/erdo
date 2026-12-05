import { vendorArt } from './security-brands.mjs';
import { probabilityLabel } from './security-format.mjs';
import { buildWatchCatalog,emptyWatchlist,filterWatchRecords,maxImportBytes,maxProducts,maxStatuses,productKey,productText,summarizeWatchlist,validateWatchlist,watchStatuses,watchStorageKey } from './watchlist-data.mjs';

function searchablePicker(input,list,candidates,onChange){
  let choice=null;
  let options=[];
  let active=-1;
  function focusOption(index){
    if(!options.length)return;
    active=Math.max(0,Math.min(index,options.length-1));
    for(const [i,el] of [...list.children].entries())el.classList.toggle('watch-option-active',i===active);
    const option=list.children[active];
    input.setAttribute('aria-activedescendant',option.id);
    option.scrollIntoView({block:'nearest'});
  }
  function close(){
    list.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    active=-1;
  }
  function select(option){
    choice=option;
    input.value=option?.label??'';
    close();
  }
  function commit(option){select(option);onChange();}
  function open(){
    if(input.disabled)return;
    options=candidates(choice?'':productText(input.value));
    active=-1;
    input.removeAttribute('aria-activedescendant');
    list.replaceChildren(...options.map((option,index)=>{
      const item=document.createElement('li');
      item.id=list.id+'-'+index;
      item.setAttribute('role','option');
      item.setAttribute('aria-selected',String(option.value===choice?.value));
      item.textContent=option.label;
      item.addEventListener('mousedown',event=>event.preventDefault());
      item.addEventListener('click',()=>{input.focus();commit(option);});
      return item;
    }));
    list.hidden=!options.length;
    input.setAttribute('aria-expanded',String(options.length>0));
  }
  input.addEventListener('focus',()=>{if(choice)input.select();open();});
  input.addEventListener('click',()=>{if(list.hidden)open();});
  input.addEventListener('input',()=>{choice=null;onChange();open();});
  input.addEventListener('blur',close);
  input.addEventListener('keydown',event=>{
    switch(event.key){
      case 'ArrowDown':case 'ArrowUp':
        event.preventDefault();
        if(list.hidden)open();
        focusOption(active===-1?(event.key==='ArrowDown'?0:options.length-1):active+(event.key==='ArrowDown'?1:-1));
        break;
      case 'Enter':
        if(!list.hidden&&active>=0){event.preventDefault();commit(options[active]);}
        break;
      case 'Escape':
        if(!list.hidden){event.preventDefault();event.stopPropagation();close();}
        break;
    }
  });
  return {select,close,refresh:()=>{if(!list.hidden)open();},get value(){return choice?.value??'';}};
}

const watch=document.querySelector('[data-watchlist]');
if(watch) void initialize();

async function initialize(){
  const el=id=>document.getElementById('watch-'+id);
  const t=(tr,en)=>document.documentElement.lang==='en'?en:tr;
  const node=(tag,text,cls)=>{
    const element=document.createElement(tag);
    if(text!=null)element.textContent=text;
    if(cls)element.className=cls;
    return element;
  };
  const anchor=(label,href)=>{
    const link=node('a',label);
    link.href=href;
    if(href.startsWith('https://'))link.rel='noreferrer';
    return link;
  };
  const labels={
    todo:['İncelenecek','To review'],reviewing:['İnceleniyor','Reviewing'],planned:['Güncelleme planlandı','Update planned'],
    updated:['Güncellendi','Updated'], 'not-applicable':['Uygulanamaz','Not applicable']
  };
  const sevNames={CRITICAL:['Kritik','Critical'],HIGH:['Yüksek','High'],MEDIUM:['Orta','Medium'],LOW:['Düşük','Low'],NONE:['Yok','None'],
    critical:['Kritik','Critical'],important:['Yüksek','High'],moderate:['Orta','Moderate'],low:['Düşük','Low']};
  const cssSeverity={CRITICAL:'critical',HIGH:'high',MEDIUM:'medium',LOW:'low',critical:'critical',important:'high',moderate:'medium',low:'low'};
  const patchLabels={available:['Yama mevcut','Patch available'],unknown:['Yama durumu bilinmiyor','Patch status unknown'],mitigation:['Azaltım belgelenmiş','Mitigation documented'],'no-fix':['Yama bulunmuyor','No fix available']};
  let notification=null;
  const message=(tr,en)=>{notification=[tr,en];el('status').textContent=t(tr,en);};
  let state=emptyWatchlist();
  try{
    const saved=localStorage.getItem(watchStorageKey);
    if(saved){
      const restored=validateWatchlist(JSON.parse(saved));
      if(!restored)throw Error('Invalid local schema');
      state=restored;
    }
  }catch{
    message('Kayıtlı liste okunamadı.','The stored watchlist could not be read.');
  }
  let catalog=null;
  let editing=-1;
  let page=0;
  let activeProduct=null;
  const pageSize=20;
  const images=new Map();
  const vendorLabel=vendor=>catalog?.vendorNames[vendor]??vendor.replaceAll('_',' ');
  let vendorOptions=[];
  let productOptions=[];
  let loadFailed=false;
  const vendorPicker=searchablePicker(el('vendor'),el('vendor-options'),query=>vendorOptions.filter(option=>productText(option.label+' '+option.value).includes(query)).slice(0,100),()=>{
    productPicker.select(null);picker();
  });
  const productPicker=searchablePicker(el('product'),el('product-options'),query=>productOptions.filter(option=>productText(option.label).includes(query)).slice(0,100),updateActions);
  function save(next,tr,en){
    state=next;
    try{localStorage.setItem(watchStorageKey,JSON.stringify(state));message(tr,en);}
    catch{message('Değişiklik bellekte kaldı. Tarayıcı depolama alanına yazılamadı.','Changes are in memory. Browser storage could not be written.');}
    page=0;
    render();
  }
  function stopEditing(){
    editing=-1;el('editor').hidden=true;el('add').hidden=false;el('version').value='';
  }
  function picker(){
    if(!catalog)return;
    const sortOptions=(a,b)=>a.label.localeCompare(b.label,document.documentElement.lang);
    vendorOptions=[...new Set([...catalog.catalog.values()].map(row=>row.vendor))].map(value=>({value,label:vendorLabel(value)})).sort(sortOptions);
    const vendor=vendorPicker.value;
    productOptions=[...catalog.catalog.values()].filter(row=>row.vendor===vendor).map(row=>({value:row.key,label:row.product})).sort(sortOptions);
    el('vendor').disabled=false;
    el('product').disabled=!vendor;
    el('vendor').placeholder=t('Üretici adı yazın','Type a vendor name');
    el('product').placeholder=t('Ürün adı yazın','Type a product name');
    el('picker-note').textContent=t('Öneriler için yazın. Ok tuşlarıyla gezinip Enter ile seçin. En çok 100 öneri gösterilir.','Type for suggestions. Use the arrow keys and Enter to select. Up to 100 suggestions are shown.');
    vendorPicker.refresh();productPicker.refresh();
    updateActions();
  }
  function updateActions(){
    el('add').disabled=!productPicker.value||state.products.length>=maxProducts;
    el('save').disabled=!productPicker.value;
  }
  function applySelection(){
    const previous=state.products[editing];
    const match=catalog?.catalog.get(productPicker.value)??(previous&&productKey(previous.vendor,previous.product)===productPicker.value?{...previous,key:productPicker.value}:null);
    if(!match)return;
    if(state.products.some((item,index)=>index!==editing&&productKey(item.vendor,item.product)===match.key)){
      message('Ürün zaten takip ediliyor.','This product is already tracked.');
      return;
    }
    const products=[...state.products];
    const item={vendor:match.vendor,product:match.product,version:el('version').value.trim()};
    if(editing>=0)products[editing]=item;
    else if(products.length<maxProducts)products.push(item);
    else return;
    const updated=validateWatchlist({...state,products});
    if(!updated){message('Yerel sürüm notu geçersiz.','Invalid local version note.');return;}
    stopEditing();
    save(updated,'Takip listesi güncellendi.','Watchlist updated.');
  }
  function editProduct(index){
    if(!catalog)return;
    const item=state.products[index];
    editing=index;
    vendorPicker.select({value:item.vendor,label:vendorLabel(item.vendor)});
    picker();
    productPicker.select({value:productKey(item.vendor,item.product),label:item.product});
    el('version').value=item.version;
    el('editor').hidden=false;
    el('add').hidden=true;
    updateActions();
    el('version').focus();
  }
  function pngOrSvg(file){
    return fetch('/portal/'+file).then(response=>{
      if(!response.ok)throw Error('Artwork unavailable');
      return response.blob();
    }).then(blob=>new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=reject;
      reader.readAsDataURL(blob);
    }));
  }
  function vendorPicture(vendor){
    const art=vendorArt(vendor);
    const file=watch.ownerDocument.documentElement.dataset.theme==='dark'&&art.dark?art.dark:art.file;
    const source=images.get(file);
    if(!source)return null;
    const img=node('img',null,'watch-vendor-art'+(art.official&&!art.dark?' intel-brand-image':''));
    img.src=source;img.alt='';img.width=58;img.height=40;
    if(!art.url)return img;
    const link=anchor('',art.url);
    link.setAttribute('aria-label',vendorLabel(vendor));
    link.append(img);
    return link;
  }
  const severity=row=>node('span',sevNames[row.severity]?t(...sevNames[row.severity]):t('Ciddiyet bilinmiyor','Severity unknown'),'intel-badge sev-'+(cssSeverity[row.severity]??'unknown'));
  function signal(row){
    const meta=node('div',null,'watch-signals');
    meta.append(severity(row));
    if(row.kev)meta.append(node('span',row.status?t('KEV · Duyuru','KEV · Advisory'):'KEV','intel-badge sev-critical'));
    if(row.status)meta.append(node('span',t(...(patchLabels[row.status]??patchLabels.unknown)),'intel-badge intel-patch-'+row.status));
    if(row.epss!=null)meta.append(node('span','EPSS '+probabilityLabel(row.epss),'intel-muted'));
    else if(row.key.startsWith('cve:'))meta.append(node('span',t('EPSS verisi yok','EPSS unavailable'),'intel-muted'));
    return meta;
  }
  function checklist(rows,target){
    target.replaceChildren();
    for(const row of rows.slice(0,5)){
      const li=node('li');
      li.append(anchor(row.title,row.href),signal(row));
      if(row.date)li.append(node('small',row.date,'intel-muted'));
      target.append(li);
    }
    if(!rows.length)target.append(node('li',t('Eşleşen kayıt yok.','No matching records.'),'intel-muted'));
  }
  function renderProducts(stats){
    const list=el('products');
    list.replaceChildren();
    list.className='watch-card-grid';
    for(const [index,item] of stats.entries()){
      const card=node('article',null,'watch-product-card');
      const heading=node('div',null,'watch-product-title');
      const logo=vendorPicture(item.vendor);
      if(logo)heading.append(logo);
      const title=node('div');
      title.append(node('small',vendorLabel(item.vendor),'intel-muted'),node('h3',item.product));
      heading.append(title);
      card.append(heading);
      if(item.version)card.append(node('p',t('Yerel sürüm: ','Local version: ')+item.version,'watch-version-note'));
      card.append(node('p',!catalog?t('Veri yükleniyor veya erişilemiyor.','Data is loading or unavailable.')
        : item.matched?item.cves+' CVE · '+item.advisories+' '+t('duyuru','advisories')
        :t('Bu snapshot ürün kapsamını doğrulamıyor.','This snapshot does not establish product scope.'),'intel-muted'));
      if(item.matched)card.append(node('p',t('Sürüm etkilenmesi doğrulanmadı','Version applicability unverified'),'watch-scope-note'));
      const actions=node('div',null,'watch-actions');
      const change=node('button',t('Düzenle','Edit'));change.type='button';change.disabled=!catalog;
      change.addEventListener('click',()=>editProduct(index));
      const show=node('button',t('Kayıtları göster','View records'));show.type='button';show.disabled=!item.matched;
      show.addEventListener('click',()=>{
        activeProduct=productKey(item.vendor,item.product);page=0;renderRecords(currentRecords());
        el('show-all').focus();
      });
      const remove=node('button',t('Çıkar','Remove'));remove.type='button';
      remove.addEventListener('click',()=>{stopEditing();save({...state,products:state.products.filter((_,i)=>i!==index)},'Ürün çıkarıldı.','Product removed.');});
      actions.append(change,show,remove);
      card.append(actions);
      list.append(card);
    }
  }
  function currentRecords(summary){
    const item=state.products.find(row=>productKey(row.vendor,row.product)===activeProduct);
    if(!item)activeProduct=null;
    el('record-filter').hidden=!item;
    el('record-product').textContent=item?vendorLabel(item.vendor)+' · '+item.product:'';
    return item?summarizeWatchlist(catalog,{products:[item]}):summary??summarizeWatchlist(catalog,state);
  }
  function renderRecords(summary){
    const list=el('records');
    list.replaceChildren();
    const rows=filterWatchRecords([...summary.advisories,...summary.cves],state.statuses,el('record-query').value,el('status-filter').value)
      .sort((a,b)=>(b.date??'').localeCompare(a.date??'')||a.key.localeCompare(b.key));
    el('record-count').textContent=rows.length+' '+t('eşleşen kayıt','matching records');
    const pages=Math.max(1,Math.ceil(rows.length/pageSize));
    page=Math.min(page,pages-1);
    el('page').textContent=(page+1)+' / '+pages;
    el('prev').disabled=page===0;el('next').disabled=page+1>=pages;
    for(const row of rows.slice(page*pageSize,(page+1)*pageSize)){
      const line=node('article',null,'watch-record');
      const body=node('div');
      const title=anchor(row.title,row.href);title.className='watch-record-link';
      body.append(title,signal(row));
      if(row.officialUrl) body.append(anchor(t('Resmi duyuru','Official advisory'),row.officialUrl));
      if(row.cves?.length){
        const linked=node('div',null,'intel-cve-chips');
        for(const id of row.cves)linked.append(anchor(id,catalog.cves.get(id)?.href??'https://www.cve.org/CVERecord?id='+encodeURIComponent(id)));
        body.append(linked);
      }
      if(row.date)body.append(node('small',row.date,'intel-muted'));
      else if(row.kevDate)body.append(node('small',t('KEV eklenme: ','KEV added: ')+row.kevDate,'intel-muted'));
      const field=node('label',null,'watch-record-status');
      field.append(node('span',t('Kişisel durum','Personal status'),'intel-muted'));
      const select=node('select');
      select.append(new Option(t('İşaretlenmedi','Not marked'),''));
      watchStatuses.forEach(value=>select.add(new Option(t(...labels[value]),value)));
      select.value=state.statuses[row.key]??'';
      select.addEventListener('change',()=>{
        const statuses={...state.statuses};
        if(select.value){
          if(!statuses[row.key]&&Object.keys(statuses).length>=maxStatuses){
            select.value='';message('Kişisel işaret sınırına ulaşıldı.','Personal status limit reached.');return;
          }
          statuses[row.key]=select.value;
        }else delete statuses[row.key];
        const previousPage=page;
        save({...state,statuses},'Kişisel durum güncellendi.','Personal status updated.');
        page=previousPage;renderRecords(summary);
        (el('records').querySelector('[data-record-key="'+CSS.escape(row.key)+'"] select')??el('status-filter')).focus();
      });
      line.dataset.recordKey=row.key;
      field.append(select);
      line.append(body,field);
      list.append(line);
    }
    if(!rows.length)list.append(node('p',t('Takip edilen ürünler için eşleşen kayıt yok.','No records match the tracked products.'),'intel-muted'));
  }
  function render(){
    if(notification)el('status').textContent=t(...notification);
    if(loadFailed)el('picker-note').textContent=t('Yerel güvenlik verileri yüklenemedi.','Local security data could not be loaded.');
    el('empty').hidden=state.products.length>0;
    el('clear').disabled=!state.products.length&&!Object.keys(state.statuses).length;
    const summary=catalog?summarizeWatchlist(catalog,state):null;
    el('dashboard').hidden=!summary||!state.products.length;
    renderProducts(summary?.products??state.products);
    if(!summary)return;
    const names={products:['Takip edilen ürün','Tracked products'],cves:['Eşleşen CVE','Matched CVEs'],critical:['Kritik CVE','Critical CVEs'],high:['Yüksek CVE','High CVEs'],
      kev:['CISA KEV','CISA KEV'],unknownSeverity:['Ciddiyet bilinmiyor','Severity unknown'],elevated:['EPSS ≥ %10','EPSS ≥ 10%'],missingEpss:['EPSS verisi yok','EPSS unavailable'],available:['Yama kanıtı','Patch evidence'],unknown:['Yama durumu bilinmiyor','Patch status unknown']};
    el('kpis').replaceChildren(...Object.entries(summary.counts).map(([key,count])=>{
      const tile=node('div',null,key==='critical'?'sev-critical':key==='high'?'sev-high':'');
      tile.append(node('strong',count),node('span',t(...names[key])));
      return tile;
    }));
    checklist(summary.priority,el('priority'));
    checklist(summary.recent,el('recent'));
    const filter=el('status-filter');
    const previous=filter.value;
    filter.replaceChildren(new Option(t('Tüm durumlar','All statuses'),''),new Option(t('İşaretlenmedi','Not marked'),'unmarked'),...watchStatuses.map(value=>new Option(t(...labels[value]),value)));
    filter.value=previous;
    renderRecords(currentRecords(summary));
    updateActions();
  }
  el('add').addEventListener('click',applySelection);
  el('save').addEventListener('click',applySelection);
  el('cancel').addEventListener('click',()=>{stopEditing();el('add').focus();});
  el('clear').addEventListener('click',()=>{
    if(confirm(t('Ürünler ve kişisel işaretler temizlensin mi?','Clear tracked products and personal marks?'))){
      stopEditing();save(emptyWatchlist(),'Takip listesi temizlendi.','Watchlist cleared.');
    }
  });
  el('export').addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
    const link=anchor('',url);link.download='security-watchlist.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  el('import').addEventListener('change',async()=>{
    const file=el('import').files[0];
    el('import').value='';
    if(!file)return;
    try{
      if(file.size>maxImportBytes)throw Error('Size');
      const imported=validateWatchlist(JSON.parse(await file.text()));
      if(!imported)throw Error('Schema');
      if((state.products.length||Object.keys(state.statuses).length)&&!confirm(t('Mevcut liste dosyadaki listeyle değiştirilsin mi?','Replace the current watchlist with this file?')))return;
      stopEditing();save(imported,'Takip listesi içe aktarıldı.','Watchlist imported.');
    }catch{message('Geçersiz takip listesi dosyası. Mevcut liste korundu.','Invalid watchlist file. Your current list was kept.');}
  });
  el('show-all').addEventListener('click',()=>{activeProduct=null;page=0;renderRecords(currentRecords());el('records').querySelector('a')?.focus();});
  el('record-query').addEventListener('input',()=>{page=0;renderRecords(currentRecords());});
  el('status-filter').addEventListener('change',()=>{page=0;renderRecords(currentRecords());});
  el('prev').addEventListener('click',()=>{page--;renderRecords(currentRecords());});
  el('next').addEventListener('click',()=>{page++;renderRecords(currentRecords());});
  new MutationObserver(()=>{picker();render();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});
  render();
  try{
    const responses=await Promise.all([fetch('/security/data.json'),fetch('/security/advisories/data.json')]);
    if(responses.some(response=>!response.ok))throw Error('Snapshot unavailable');
    const [cves,advisories]=await Promise.all(responses.map(response=>response.json()));
    catalog=buildWatchCatalog(cves,advisories);
    const files=new Set();
    // Use only the public catalogue to select artwork requests, never the private watchlist.
    for(const {vendor} of catalog.catalog.values()){
      const art=vendorArt(vendor);files.add(art.file);if(art.dark)files.add(art.dark);
    }
    const results=await Promise.allSettled([...files].map(async file=>[file,await pngOrSvg(file)]));
    for(const result of results)if(result.status==='fulfilled')images.set(...result.value);
    picker();render();
  }catch{
    loadFailed=true;render();
  }
}
