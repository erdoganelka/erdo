import * as logic from './tool-logic.mjs';

const lang=()=>document.documentElement.lang==='en'?'en':'tr';
const tr=(a,b)=>lang()==='en'?b:a;
const find=id=>document.getElementById(id);
const normalized=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/ı/g,'i').trim();

const search=find('tool-search'), category=find('tool-category');
if(search&&category){
  const cards=[...document.querySelectorAll('[data-tool-category]')].map(el=>({
    el, keywords:normalized([...el.querySelectorAll('[data-en]')].flatMap(x=>[x.dataset.en,x.dataset.tr]).join(' '))
  }));
  const filter=()=>{
    const terms=normalized(search.value).split(/\s+/).filter(Boolean);
    let count=0;
    for(const {el,keywords} of cards){
      el.hidden=(category.value!=='all'&&category.value!==el.dataset.toolCategory)||!terms.every(term=>keywords.includes(term));
      if(!el.hidden)count++;
    }
    find('tool-empty').hidden=count>0;
  };
  search.addEventListener('input',filter);
  category.addEventListener('change',filter);
}

const app=document.querySelector('[data-tool]');
if(app)setupTool(app);

const ipTypes={
 global:['Küresel tekil adres','Global unicast'],private:['Özel / yerel ağ','Private / local network'],
 mapped:['IPv4 eşlemeli','IPv4-mapped'],loopback:['Geri döngü','Loopback'],
 linkLocal:['Bağlantı yerel','Link-local'],multicast:['Çok noktaya yayın','Multicast'],
 reserved:['Ayrılmış','Reserved'],special:['Özel kullanım','Special purpose'],
 specialGlobal:['Küresel erişimli özel kullanım','Globally reachable special purpose'],
 shared:['Paylaşımlı adres alanı (CGNAT)','Shared address space (CGNAT)'],
 documentation:['Dokümantasyon','Documentation'],benchmark:['Kıyaslama','Benchmarking'],
 unspecified:['Belirtilmemiş','Unspecified'],broadcastType:['Sınırlı yayın','Limited broadcast']
};
const ipLabel=type=>tr(...ipTypes[type]);
const formatted=(n,precision=2)=>new Intl.NumberFormat(lang(),{maximumFractionDigits:precision}).format(n);
const bytes=n=>{
  const scale=n>=1e12?['TB','TiB']:n>=1e9?['GB','GiB']:n>=1e6?['MB','MiB']:null;
  return scale?scale.map(unit=>formatted(n/logic.units[unit],6)+' '+unit).join(' / '):formatted(n,3)+' B';
};
const speed=n=>formatted(n/1e6,6)+' Mbps / '+formatted(n/1e9,6)+' Gbps';
const duration=n=>n>=60?formatted(n/60)+' '+tr('dk','min')+' ('+formatted(n,3)+' s)':formatted(n,6)+' s';
const element=(tag,value)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;return e;};
const result=(rows,extras={})=>({rows,...extras});
const row=(a,b,value)=>[tr(a,b),String(value)];

function setupTool(app){
  const form=find('tool-form'), output=find('tool-result'), status=find('tool-status'), actions=find('tool-result-actions');
  const download=actions.querySelector('[data-tool-download]');
  const field=key=>find('tool-'+key);
  const value=key=>field(key).value;
  const checked=key=>field(key)?.checked===true;
  const tool=app.dataset.tool;
  let current=null, notification=null, epoch=0;

  function showStatus(message){
    status.textContent=message?message():'';
  }
  function setStatus(message){
    notification=message;
    showStatus(message);
  }
  const errorMessage=code=>{
    const codes={
      invalid:['Alanları ve izin verilen aralıkları kontrol edin.','Check the fields and their allowed ranges.'],
      input:['Bir değer girin.','Enter a value.'],size:['Girdi, boyut veya derinlik sınırını aşıyor.','Input exceeds the size or nesting limit.'],
      ip:['Geçerli bir IP adresi girin.','Enter a valid IP address.'],
      groups:['En az bir seçenek işaretleyin.','Select at least one option.'],
      random:['Üretim tamamlanamadı. Yeniden deneyin.','Generation could not finish. Try again.'],
      base64:['Geçersiz Base64 veya UTF-8 metni.','Invalid Base64 or UTF-8 text.'],
      url:['Geçersiz URL kaçış dizisi veya Unicode girdisi.','Invalid URL escape sequence or Unicode input.'],
      raid:['Bu RAID seviyesi için disk sayısını ve RAID 10 çift disk kuralını kontrol edin.','Check the drive count for this RAID level and the even-drive rule for RAID 10.'],
      uuid:['Geçerli bir UUID v4 girin.','Enter a valid UUID v4.'],
      crypto:['Güvenli tarayıcı bağlamı (HTTPS veya localhost) gerekir.','This operation requires a secure browser context (HTTPS or localhost).']
    };
    if(code.startsWith('json:')){
      const location=code.slice(5).match(/\d+/g);
      return tr('Geçersiz JSON.','Invalid JSON.')+(location?.length===1?' '+tr('Karakter','Character')+' '+location[0]+'.':
        location?.length===2?' '+tr('Satır','Line')+' '+location[0]+', '+tr('sütun','column')+' '+location[1]+'.':'');
    }
    return tr(...(codes[code]??['İşlem tamamlanamadı. Girdiyi kontrol edin.','The operation could not finish. Check the input.']));
  };
  async function copyText(text){
    try{
      await navigator.clipboard.writeText(text);
      setStatus(()=>tr('Kopyalandı.','Copied.'));
    }catch{
      setStatus(()=>tr('Panoya erişilemedi. Metni seçerek kopyalayın.','Clipboard unavailable. Select the text to copy it.'));
    }
  }
  function render(){
    output.replaceChildren();
    showStatus(notification);
    actions.hidden=!current?.copy;
    download.hidden=!current?.download;
    if(!current)return;
    const data=current.render();
    current.copy=data.copy??(data.rows?.length?data.rows.map(([label,val])=>label+': '+val).join('\n'):null);
    current.download=data.download;
    actions.hidden=current.copy===null;
    download.hidden=!current.download;
    if(data.text!==undefined){
      const pre=element('pre',data.text);
      pre.className='tool-raw';
      pre.tabIndex=0;
      output.append(pre);
    }
    if(data.rows?.length){
      const list=element('dl');
      list.className='tool-values';
      for(const [label,val] of data.rows){
        list.append(element('dt',label),element('dd',val));
      }
      output.append(list);
    }
    if(data.items){
      const items=element('ul');
      items.className='tool-result-list';
      for(const [label,value] of data.items){
        const li=element('li'), button=element('button',tr('Kopyala','Copy'));
        button.type='button'; button.setAttribute('aria-label',label+' '+tr('kopyala','copy'));
        li.append(element('span',label),element('code',value),button);
        button.addEventListener('click',()=>copyText(value));
        items.append(li);
      }
      output.append(items);
    }
    if(data.meter!==undefined){
      const meter=element('meter');
      meter.min=0;meter.max=4;meter.value=data.meter;
      meter.setAttribute('aria-label',tr('Tahmini parola gücü','Estimated password strength'));
      output.append(meter);
    }
    if(data.chart){
      const total=data.chart.reduce((sum,[,n])=>sum+n,0);
      const chart=element('div');chart.className='tool-chart';
      for(const [label,n] of data.chart){
        const progress=element('progress');progress.max=total||1;progress.value=n;
        progress.setAttribute('aria-label',label);
        chart.append(element('span',label+' · '+(total?formatted(100*n/total,1):'0')+'%'),progress);
      }
      output.append(chart);
    }
    if(data.note)output.append(element('p',data.note));
  }
  function makeOutput(display){
    current={render:display};
    setStatus(()=>tr('İşlem tamamlandı.','Done.'));
    render();
  }
  function needCrypto(){
    if(!globalThis.crypto?.subtle||!globalThis.crypto.randomUUID)throw new Error('crypto');
  }
  async function calculate(){
    if(tool==='subnet-calculator'){
      const x=logic.subnet(value('ip'),value('prefix'));
      return ()=>result([
        row('Alt ağ maskesi','Subnet mask',x.mask),row('Ters maske','Wildcard mask',x.wildcard),
        row('Ağ adresi','Network address',x.network),row('Yayın adresi','Broadcast address',x.broadcast??tr('Uygulanmaz','Not applicable')),
        row('İlk kullanılabilir','First usable',x.first),row('Son kullanılabilir','Last usable',x.last),
        row('Toplam adres','Total addresses',formatted(x.total,0)),row('Kullanılabilir adres','Usable hosts',formatted(x.hosts,0))
      ]);
    }
    if(tool==='ip-analyzer'){
      const x=logic.analyzeIp(value('ip'));
      return ()=>result([
        row('Sürüm','Version',x.version),row('Standart gösterim','Canonical form',x.address),
        row('Sınıf','Class',ipLabel(x.type)),...(x.range?[row('Eşleşen önek','Matching prefix',x.range)]:[]),
        ...(x.expanded?[row('Açık gösterim','Expanded form',x.expanded)]:[]),
        ...(x.mapped?[row('Eşlenen IPv4','Mapped IPv4',x.mapped),row('IPv4 sınıfı','IPv4 class',ipLabel(x.embeddedType))]:[])
      ]);
    }
    if(tool==='password-generator'){
      needCrypto();
      const values=logic.passwords(value('length'),value('count'),['upper','lower','digits','symbols'].filter(checked),checked('ambiguous'));
      return ()=>({items:values.map((s,i)=>[tr('Parola','Password')+' '+(i+1),s]),copy:values.join('\n')});
    }
    if(tool==='password-strength'){
      const x=logic.strength(value('password'));
      return ()=>result([
        row('Karakter sayısı','Characters',x.len),row('Tahmini güç','Estimated strength',
          lang()==='tr'?['Çok zayıf','Zayıf','Orta','Güçlü','Çok güçlü'][x.score]:['Very weak','Weak','Fair','Strong','Very strong'][x.score]),
        row('Tekrar','Repetition',x.repeated?tr('Tespit edildi','Detected'):tr('Tespit edilmedi','Not detected')),
        row('Yaygın zayıf dizi','Common weak pattern',x.common?tr('Tespit edildi','Detected'):tr('Tespit edilmedi','Not detected'))
      ],{meter:x.score,note:x.score<3?tr('Daha uzun, benzersiz bir parola üretin. Yaygın dizileri ve tekrarları çıkarın.','Generate a longer unique password. Remove common sequences and repetition.'):
        tr('Bu parolayı başka bir hesapta tekrar kullanmayın.','Avoid reusing this password for another account.')});
    }
    if(tool==='hash-generator'){
      needCrypto();
      const file=field('file').files[0];
      if(file?.size>logic.maxFile)throw new Error('size');
      const input=file?await file.arrayBuffer():value('input');
      const hashes=await logic.sha(input,[['sha256','SHA-256'],['sha384','SHA-384'],['sha512','SHA-512']].filter(([k])=>checked(k)).map(([,v])=>v));
      return ()=>({items:hashes,copy:hashes.map(x=>x.join('  ')).join('\n')});
    }
    if(tool==='json-formatter'){
      const mode=value('mode'), text=logic.json(value('input'),mode,value('indent'));
      return ()=>mode==='validate'?result([row('JSON','JSON',tr('Geçerli','Valid'))]):
        {text,copy:text,download:['formatted.json','application/json',text]};
    }
    if(tool==='base64-converter'){
      const text=logic.base64(value('input'),value('mode'),checked('safe'));
      return ()=>({text,copy:text});
    }
    if(tool==='uuid-generator'){
      if(value('mode')==='validate'){
        if(!logic.isUuid4(value('uuid')))throw new Error('uuid');
        return ()=>result([row('UUID v4','UUID v4',tr('Geçerli','Valid'))]);
      }
      needCrypto();
      const text=logic.uuids(value('count')).join('\n');
      return ()=>({text,copy:text,download:['uuid-v4.txt','text/plain',text]});
    }
    if(tool==='url-encoder'){
      const text=logic.urlConvert(value('input'),value('mode'),checked('full'));
      return ()=>({text,copy:text});
    }
    if(tool==='raid-calculator'){
      const x=logic.raid(value('level'),value('count'),value('capacity'),value('unit'));
      return ()=>result([
        row('En az disk','Minimum drives',x.min),row('Ham kapasite','Raw capacity',bytes(x.raw)),
        row('Kullanılabilir','Usable',bytes(x.usable)),row('Yedeklilik ek yükü','Redundancy overhead',bytes(x.overhead)),
        row('Arıza toleransı','Failure tolerance',x.tolerance==='pairs'?tr('Bir disk garanti; her aynada en çok bir disk','One guaranteed; up to one failure per mirror'):x.tolerance)
      ],{chart:[[tr('Kullanılabilir','Usable'),x.usable],[tr('Yedeklilik','Redundancy'),x.overhead]]});
    }
    if(tool==='backup-calculator'){
      const x=logic.backup(...['size','unit','change','days','frequency','compression','dedupe','overhead','margin'].map(value));
      const chart=[[tr('Tam yedekler','Full backups'),x.full],[tr('Artımlı yedekler','Incrementals'),x.incremental],
        [tr('Depolama ek yükü','Storage overhead'),x.overhead],[tr('Güvenlik payı','Safety margin'),x.margin]];
      return ()=>result([
        row('Tam yedek sayısı','Full backup count',x.fulls),row('Artımlı yedek sayısı','Incremental count',x.incrementals),
        ...chart.map(([label,n])=>[label,bytes(n)]),row('Tahmini toplam','Estimated total',bytes(x.total))
      ],{chart});
    }
    const x=logic.bandwidth(...['size','unit','speed','speedUnit','efficiency','target','timeUnit'].map(value));
    return ()=>result([row('Teorik bağlantı hızı','Theoretical link speed',speed(x.theoretical)),
      row('Tahmini etkin hız','Estimated effective speed',speed(x.effective)),
      row('Tahmini aktarım süresi','Estimated transfer time',duration(x.seconds)),
      row('Hedef süre için gerekli bağlantı hızı','Required link speed for target',speed(x.required))]);
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const token=++epoch;
    current=null;
    setStatus(()=>tr('İşleniyor…','Working…'));
    render();
    try{
      const display=await calculate();
      if(token===epoch)makeOutput(display);
    }catch(error){
      if(token===epoch)setStatus(()=>errorMessage(error.message??'invalid'));
    }
  });
  form.addEventListener('reset',()=>{
    epoch++;
    current=null;
    notification=null;
    if(field('password'))field('password').type='password';
    render();
  });
  window.addEventListener('pagehide',()=>form.reset());
  field('show')?.addEventListener('change',()=>{field('password').type=checked('show')?'text':'password';});
  if(tool==='json-formatter')field('file').addEventListener('change',async()=>{
    const file=field('file').files[0];
    if(!file)return;
    const token=++epoch;
    try{
      if(file.size>logic.maxText)throw new Error('size');
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(token===epoch){field('input').value=text;setStatus(()=>tr('JSON dosyası alındı.','JSON file imported.'));}
    }catch(error){if(token===epoch)setStatus(()=>errorMessage(error.message));}
    finally{if(token===epoch)field('file').value='';}
  });
  actions.querySelector('[data-tool-copy]').addEventListener('click',()=>copyText(current.copy));
  download.addEventListener('click',()=>{
    if(!current?.download)return;
    const [name,type,contents]=current.download;
    const url=URL.createObjectURL(new Blob([contents],{type}));
    const a=element('a');a.href=url;a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
}
