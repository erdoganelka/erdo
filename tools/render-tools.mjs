const categories = {
  network:['Ağ','Network'], security:['Güvenlik','Security'],
  developer:['Geliştirici','Developer'], infrastructure:['Altyapı','Infrastructure'],
  storage:['Depolama ve Yedekleme','Storage and Backup']
};
const n=(key,tr,en,value,min,max,step='1')=>({key,tr,en,type:'number',value,min,max,step});
const t=(key,tr,en,value='',type='text',max=512)=>({key,tr,en,value,type,max});
const s=(key,tr,en,options)=>({key,tr,en,type:'select',options});
const c=(key,tr,en,checked=false)=>({key,tr,en,type:'checkbox',checked});
const area=(tr='Girdi',en='Input')=>t('input',tr,en,'','textarea',262144);
const file=(tr,en,accept='')=>({...t('file',tr,en,'','file'),accept});
const mode=()=>s('mode','İşlem','Operation',[['encode','Kodla','Encode'],['decode','Çöz','Decode']]);
const choice=(value,tr,en)=>[value,tr,en];
const tool=(slug,category,tr,en,description,note,example,fields)=>({slug,category,tr,en,description,note,example,fields});

export const tools=[
 tool('subnet-calculator','network','IPv4 Alt Ağ Hesaplayıcı','IPv4 Subnet Calculator',
  ['IPv4 ağ sınırlarını, maskeleri ve kullanılabilir adresleri hesaplayın.','Calculate IPv4 network boundaries, masks and usable addresses.'],
  ['/31 noktadan noktaya bağlantıda iki adres de kullanılabilir. /32 tek adresi gösterir. Bu öneklerde ayrı yayın adresi yoktur.','Both /31 addresses are usable on point-to-point links. A /32 identifies one address. Neither prefix has a separate broadcast address.'],
  ['192.168.1.130 ve /26 → ağ 192.168.1.128, 62 kullanılabilir adres.','192.168.1.130 and /26 → network 192.168.1.128 with 62 usable addresses.'],
  [t('ip','IPv4 adresi','IPv4 address','192.168.1.130'),n('prefix','CIDR öneki','CIDR prefix',26,0,32)]),
 tool('ip-analyzer','network','IP Adresi Analiz Aracı','IP Address Analyzer',
  ['IPv4 ve IPv6 adreslerini doğrulayın, standart gösterimleri ve kullanım sınıflarını görün.','Validate IPv4 and IPv6 addresses and inspect their standard forms and address classes.'],
  ['Sınıflandırma IANA özel kullanım kayıtları ve ilgili RFC’lere dayanır. Gerçek ağ erişimini ölçmez. Yalnızca çıplak IP adresi girin.','Classification follows IANA special-purpose registries and relevant RFCs. Reachability is not tested. Enter a bare IP address.'],
  ['::ffff:192.168.1.10 → IPv4 eşlemeli IPv6 ve özel IPv4.','::ffff:192.168.1.10 → IPv4-mapped IPv6 with private embedded IPv4.'],
  [t('ip','IP adresi','IP address','2001:db8::1')]),
 tool('password-generator','security','Parola Üretici','Password Generator',
  ['Seçtiğiniz karakter kümelerinden güvenli rastgele parolalar üretin.','Generate secure random passwords from the character groups you select.'],
  ['Her parola seçilen kümelerin her birinden en az bir karakter içerir. Parolalar sayfa kapandığında silinir.','Each password includes at least one character from every selected group. Passwords are cleared when the page closes.'],
  ['20 karakter, 5 parola ve tüm karakter kümeleri.','Choose 20 characters, 5 passwords and all character groups.'],
  [n('length','Karakter sayısı','Length',20,4,128),n('count','Parola sayısı','Password count',3,1,25),c('upper','Büyük harf','Uppercase',true),c('lower','Küçük harf','Lowercase',true),c('digits','Rakam','Numbers',true),c('symbols','Sembol','Symbols',true),c('ambiguous','Benzer karakterleri çıkar','Exclude look-alike characters')]),
 tool('password-strength','security','Parola Gücü Analizi','Password Strength Analyzer',
  ['Parola uzunluğunu, tekrarları ve yaygın zayıf dizileri cihazınızda inceleyin.','Check password length, repetition and common weak patterns on your device.'],
  ['Sonuç yaklaşık bir sezgisel değerlendirmedir. Sızıntı veritabanı kontrolü veya kırılma süresi hesaplaması yapmaz.','This is a heuristic estimate. It does not check breach databases or calculate cracking times.'],
  ['Deneme için qwerty12345 girin ve yaygın dizi uyarısını inceleyin.','Try qwerty12345 to see the common-pattern warning.'],
  [t('password','Parola','Password','','password'),c('show','Parolayı göster','Show password')]),
 tool('hash-generator','security','SHA Özet Üretici','Hash Generator',
  ['Metnin veya yerel dosyanın SHA-256, SHA-384 ve SHA-512 özetini hesaplayın.','Compute SHA-256, SHA-384 and SHA-512 digests of text or a local file.'],
  ['Özetleme şifreleme değildir. SHA özetleri tek başına parola saklamaya uygun değildir. Seçili dosya metne önceliklidir. Dosya sınırı 16 MiB.','Hashing is not encryption. Raw SHA digests are unsuitable for password storage. A selected file takes priority over text. Files are limited to 16 MiB.'],
  ['abc metninin SHA-256 özeti ba7816bf ile başlar.','The SHA-256 digest of abc begins with ba7816bf.'],
  [area('Metin','Text'),file('Yerel dosya','Local file'),c('sha256','SHA-256','SHA-256',true),c('sha384','SHA-384','SHA-384'),c('sha512','SHA-512','SHA-512')]),
 tool('json-formatter','developer','JSON Biçimlendirici','JSON Formatter',
  ['JSON metnini doğrulayın, biçimlendirin veya küçültün.','Validate, format or minify JSON text.'],
  ['Girinti 1–8 boşluk. Yerel UTF-8 JSON dosyası en çok 256 KiB olabilir. Sayı ve anahtar yazımı korunur.','Indent with 1–8 spaces. Import a local UTF-8 JSON file up to 256 KiB. Number and key spelling are preserved.'],
  ['{"ready":true,"items":[1,2]} örneğini iki boşlukla biçimlendirin.','Format {"ready":true,"items":[1,2]} with two-space indentation.'],
  [area('JSON metni','JSON text'),file('JSON dosyası içe aktar','Import JSON file','.json,application/json'),s('mode','İşlem','Operation',[choice('format','Biçimlendir','Format'),choice('minify','Küçült','Minify'),choice('validate','Doğrula','Validate')]),n('indent','Girinti boşluğu','Indent spaces',2,1,8)]),
 tool('base64-converter','developer','Base64 Dönüştürücü','Base64 Converter',
  ['Unicode metni standart veya URL uyumlu Base64 ile dönüştürün.','Convert Unicode text using standard or URL-safe Base64.'],
  ['Base64 şifreleme değildir. Çözme işlemi geçerli UTF-8 metin bekler.','Base64 is not encryption. Decoding expects valid UTF-8 text.'],
  ['Merhaba → TWVyaGFiYQ==.','Merhaba → TWVyaGFiYQ==.'],
  [area(),mode(),c('safe','URL uyumlu Base64','URL-safe Base64')]),
 tool('uuid-generator','developer','UUID Üretici','UUID Generator',
  ['UUID v4 üretin veya sürüm ve varyantını doğrulayın.','Generate UUID v4 identifiers or validate their version and variant.'],
  ['Güvenli tarayıcı rastgeleliği kullanılır. Bir işlemde en çok 100 UUID üretilir.','Uses secure browser randomness. Generate up to 100 UUIDs in one operation.'],
  ['Bir test veri kümesi için 10 UUID üretip metin olarak indirin.','Generate 10 UUIDs for a test dataset and download them as text.'],
  [s('mode','İşlem','Operation',[choice('generate','Üret','Generate'),choice('validate','Doğrula','Validate')]),n('count','UUID sayısı','UUID count',1,1,100),t('uuid','Doğrulanacak UUID v4','UUID v4 to validate')]),
 tool('url-encoder','developer','URL Kodlayıcı ve Çözücü','URL Encoder and Decoder',
  ['Unicode metni URL bileşeni veya tam URL olarak kodlayın ve çözün.','Encode and decode Unicode text as a URL component or complete URL.'],
  ['Bileşen kipi &, ? ve / gibi ayraçları da kodlar. Tam URL kipi yapısal ayraçları korur. + işareti boşluğa çevrilmez.','Component mode escapes separators such as &, ? and /. Full URL mode preserves URL structure. A plus sign remains a plus sign.'],
  ['a&b bileşen olarak a%26b olur.','As a component, a&b becomes a%26b.'],
  [area(),mode(),c('full','Tam URL kipi','Full URL mode')]),
 tool('raid-calculator','storage','RAID Kapasite Hesaplayıcı','RAID Capacity Calculator',
  ['RAID 0, 1, 5, 6 ve 10 için ham ve kullanılabilir kapasiteyi karşılaştırın.','Compare raw and usable capacity for RAID 0, 1, 5, 6 and 10.'],
  ['Eş boyutlu diskler, ayrılmış yedek disk yok. TB ondalık, TiB ikiliktir. RAID 10’da hangi aynaların etkilendiği önemlidir. RAID bir yedekleme değildir.','Assumes equal-sized drives and no hot spare. TB is decimal and TiB is binary. RAID 10 tolerance depends on which mirror members fail. RAID is not a backup.'],
  ['4 × 4 TB RAID 5 → 16 TB ham, 12 TB kullanılabilir.','4 × 4 TB RAID 5 → 16 TB raw and 12 TB usable.'],
  [s('level','RAID seviyesi','RAID level',['5','0','1','6','10']),n('count','Disk sayısı','Drive count',4,2,256),n('capacity','Disk başına kapasite','Capacity per drive',4,0.000001,1e9,'any'),s('unit','Disk kapasite birimi','Drive capacity unit',['TB','TiB','GB','GiB'])]),
 tool('backup-calculator','storage','Yedekleme Kapasitesi Hesaplayıcı','Backup Capacity Calculator',
  ['Tam ve artımlı yedekler için kapasite ve güvenlik payı tahmin edin.','Estimate full and incremental backup capacity with a safety margin.'],
  ['İlk gün tam yedek alınır. Her tam yedek aralığı arasında günde bir artımlı yedek varsayılır. Sıkıştırma ve tekilleştirme kalan veri boyutuna sırayla uygulanır. Tahmin zincir taşması ve sağlayıcıya özel ek maliyetleri içermez.','Day one is a full backup. Assumes one incremental per non-full day. Compression and deduplication are applied in sequence to the remaining data. Estimates exclude chain spillover and vendor-specific costs.'],
  ['1 TB, %5 değişim, 7 gün ve haftalık tam yedek → ek pay öncesi 1,30 TB.','1 TB, 5% daily change, 7 days and a weekly full → 1.30 TB before overhead.'],
  [n('size','Kaynak veri boyutu','Source data size',1,0.000001,1e9,'any'),s('unit','Veri birimi','Data unit',['TB','TiB','GB','GiB','MB','MiB']),n('change','Günlük değişim (%)','Daily change (%)',5,0,100,'any'),n('days','Saklama (gün)','Retention (days)',30,1,3650),n('frequency','Tam yedek aralığı (gün)','Full backup interval (days)',7,1,3650),n('compression','Sıkıştırma azalması (%)','Compression reduction (%)',0,0,99,'any'),n('dedupe','Tekilleştirme azalması (%)','Deduplication reduction (%)',0,0,99,'any'),n('overhead','Depolama ek yükü (%)','Storage overhead (%)',10,0,100,'any'),n('margin','Güvenlik payı (%)','Safety margin (%)',20,0,100,'any')]),
 tool('bandwidth-calculator','infrastructure','Bant Genişliği ve Aktarım Hesaplayıcı','Bandwidth and Transfer Calculator',
  ['Aktarım süresini veya hedef süre için gerekli ağ hızını tahmin edin.','Estimate transfer time or bandwidth required for a target duration.'],
  ['1 bayt 8 bittir. MB/GB/TB ondalık, MiB/GiB/TiB ikiliktir. Verimlilik, bağlantı hızından tahmini aktarım hızına geçişi modeller.','One byte is eight bits. MB/GB/TB are decimal and MiB/GiB/TiB binary. Efficiency estimates throughput from theoretical link speed.'],
  ['1 GB, 100 Mbps ve %100 verim → 80 saniye.','1 GB at 100 Mbps with 100% efficiency → 80 seconds.'],
  [n('size','Dosya boyutu','File size',1,0.000001,1e9,'any'),s('unit','Boyut birimi','Size unit',['GB','MB','TB','GiB','MiB','TiB']),n('speed','Bağlantı hızı','Link speed',100,0.000001,1e9,'any'),s('speedUnit','Hız birimi','Speed unit',['Mbps','Gbps']),n('efficiency','Verimlilik (%)','Efficiency (%)',85,1,100,'any'),n('target','Hedef süre','Target duration',1,0.000001,1e9,'any'),s('timeUnit','Süre birimi','Time unit',[choice('min','Dakika','Minutes'),choice('s','Saniye','Seconds'),choice('h','Saat','Hours')])])
];

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const copy=(tr,en)=>'<span data-tr="'+esc(tr)+'" data-en="'+esc(en)+'">'+esc(tr)+'</span>';
const link=(item)=>'/tools/'+item.slug+'/';
const title=['Teknoloji Araçları','Technology Tools'];
const privacy=['Verileriniz tarayıcıda işlenir.','Your data is processed in your browser.'];
const styles='<link rel="stylesheet" href="/portal/tools-center.css">';
const code='<script type="module" src="/portal/tools-center.js"></script>';
const name=item=>copy(item.tr,item.en);
export const toolIllustrations=tools.map(item=>'tool-'+item.slug+'.svg');
const illustration=item=>'<img class="tool-illustration" src="/portal/tool-'+item.slug+'.svg" width="112" height="104" alt="">';
const option=(raw)=>Array.isArray(raw)?raw:[raw,raw,raw];
function options(list){
  return list.map(raw=>{
    const [v,tr,en]=option(raw);
    return '<option value="'+esc(v)+'" data-tr="'+esc(tr)+'" data-en="'+esc(en)+'">'+esc(tr)+'</option>';
  }).join('');
}
function input(f){
  const key='tool-'+f.key;
  const label=copy(f.tr,f.en);
  const common=' id="'+key+'" autocomplete="off"';
  if(f.type==='checkbox')return '<label class="tool-check"><input type="checkbox"'+common+(f.checked?' checked':'')+'>'+label+'</label>';
  let control;
  if(f.type==='select')control='<select'+common+'>'+options(f.options)+'</select>';
  else if(f.type==='textarea')control='<textarea'+common+' maxlength="'+f.max+'" rows="8" spellcheck="false"></textarea>';
  else if(f.type==='file')control='<input type="file"'+common+(f.accept?' accept="'+esc(f.accept)+'"':'')+'>';
  else control='<input type="'+f.type+'"'+common+' value="'+esc(f.value)+'"'+
    (f.type==='number'?' min="'+f.min+'" max="'+f.max+'" step="'+f.step+'" inputmode="decimal"':' maxlength="'+f.max+'" spellcheck="false"')+'>';
  return '<label class="tool-field'+(f.type==='textarea'||f.type==='file'?' tool-wide':'')+'" for="'+key+'">'+label+control+'</label>';
}
function card(item){
  const [tr,en]=categories[item.category];
  return '<article class="tool-card" data-tool-category="'+item.category+'">'+illustration(item)+
    '<div><p class="tool-category">'+copy(tr,en)+'</p><h2><a href="'+link(item)+'">'+name(item)+'</a></h2>'+
    '<p>'+copy(...item.description)+'</p><span class="tool-open" aria-hidden="true">'+copy('Aracı aç','Open tool')+' <span>→</span></span></div></article>';
}
export function renderToolPages(page){
  const filters=options([['all','Tüm kategoriler','All categories'],...Object.entries(categories).map(([key,[tr,en]])=>[key,tr,en])]);
  const index='<section class="tool-intro"><h1>'+copy(...title)+'</h1><p>'+copy('IT ekipleri için ağ, güvenlik, geliştirme ve altyapı araçları.','Network, security, development and infrastructure utilities for IT teams.')+'</p><p class="tool-privacy">'+copy(...privacy)+'</p></section>'+
    '<div class="tool-filter" data-tool-filter><label class="tool-field">'+copy('Araç ara','Search tools')+'<input id="tool-search" type="search" autocomplete="off" maxlength="100"></label><label class="tool-field">'+copy('Kategori','Category')+'<select id="tool-category">'+filters+'</select></label></div>'+
    '<p id="tool-empty" role="status" hidden>'+copy('Aramanıza uygun araç bulunamadı.','No tools match your search.')+'</p>'+
    '<div class="tool-grid">'+tools.map(card).join('')+'</div>';
  return [['/tools/index.html',page('/tools/',title,'Tarayıcıda yerel çalışan ağ, güvenlik, geliştirici, altyapı ve yedekleme araçları.',index,'',styles+code)],
    ...tools.map(item=>{
      const related=[...tools.filter(x=>x!==item&&x.category===item.category),...tools.filter(x=>x.category!==item.category)].slice(0,3);
      const body='<nav class="tool-crumb" aria-label="Breadcrumb"><a href="/">'+copy('Ana Sayfa','Home')+'</a><span aria-hidden="true">/</span><a href="/tools/">'+copy(...title)+'</a></nav>'+
        '<section class="tool-intro tool-page-intro"><div><p class="tool-category">'+copy(...categories[item.category].slice(0,2))+'</p><h1>'+name(item)+'</h1><p>'+copy(...item.description)+'</p><p class="tool-privacy">'+copy(...privacy)+'</p></div>'+illustration(item)+'</section>'+
        '<div class="tool-workbench" data-tool="'+item.slug+'"><form class="tool-panel" id="tool-form" autocomplete="off" novalidate>'+
        '<div class="tool-fields">'+item.fields.map(input).join('')+'</div>'+
        '<div class="tool-actions"><button class="tool-primary" type="submit">'+copy('Çalıştır','Run')+'</button><button type="reset">'+copy('Sıfırla','Reset')+'</button></div></form>'+
        '<section class="tool-panel tool-output" aria-labelledby="tool-result-heading"><h2 id="tool-result-heading">'+copy('Sonuç','Result')+'</h2><p id="tool-status" role="status" aria-live="polite"></p>'+
        '<div id="tool-result"></div><div class="tool-actions" id="tool-result-actions" hidden><button type="button" data-tool-copy>'+copy('Sonucu kopyala','Copy result')+'</button>'+
        '<button type="button" data-tool-download hidden>'+copy('İndir','Download')+'</button></div></section></div>'+
        '<section class="tool-notes"><h2>'+copy('Kullanım','How to use')+'</h2><p>'+copy(...item.note)+'</p><p><strong>'+copy('Örnek','Example')+'</strong> '+copy(...item.example)+'</p>'+
        (item.slug==='ip-analyzer'?'<p><a href="https://www.iana.org/assignments/iana-ipv4-special-registry">IANA IPv4</a> · <a href="https://www.iana.org/assignments/iana-ipv6-special-registry">IANA IPv6</a></p>':'')+
        '<h2>'+copy('İlgili araçlar','Related tools')+'</h2><ul>'+related.map(x=>'<li><a href="'+link(x)+'">'+name(x)+'</a></li>').join('')+'</ul></section>';
      return [link(item)+'index.html',page(link(item),[item.tr,item.en],item.description[0],body,'',styles+code)];
    })];
}
export function homepageTools(){
  return '<section class="portal-tool-strip"><div class="section-heading"><h2>'+copy(...title)+'</h2><a class="radar-jump" href="/tools/">'+copy('Tüm araçlar','All tools')+'</a></div><div class="portal-tool-links">'+
    [tools[0],tools[4],tools[5],tools[9]].map(item=>'<a href="'+link(item)+'">'+name(item)+'</a>').join('')+'</div></section>';
}
