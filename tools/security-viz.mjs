export function severityDonut(records, labels, words) {
  const order=['CRITICAL','HIGH','MEDIUM','LOW','NONE','UNKNOWN'];
  const counts=new Map();
  for(const record of records) {
    const key=record.cvss?.severity ?? 'UNKNOWN';
    counts.set(key,(counts.get(key)??0)+1);
  }
  let offset=0;
  const arcs=order.map(key=>{
    const share=(counts.get(key)??0)/Math.max(1,records.length)*100;
    if(!share) return '';
    const part='<circle class="donut-'+key.toLowerCase()+'" cx="80" cy="80" r="60" pathLength="100" stroke-dasharray="'+share+' '+(100-share)+'" stroke-dashoffset="'+(-offset)+'"/>';
    offset+=share;
    return part;
  }).join('');
  return '<div class="severity-summary"><svg viewBox="0 0 160 160" aria-hidden="true"><g transform="rotate(-90 80 80)">'+arcs+
    '</g><text x="80" y="85" text-anchor="middle">'+records.length+'</text></svg><ul>'+
    order.map(key=>{
      const label=key==='UNKNOWN'?words('Bilinmiyor','Unknown'):words(...labels[key]);
      return '<li class="donut-'+key.toLowerCase()+'"><i aria-hidden="true"></i>'+
        (key==='UNKNOWN'?label:'<a href="/security/cve/?severity='+key+'">'+label+'</a>')+'<strong>'+(counts.get(key)??0)+'</strong></li>';
    }).join('')+'</ul></div>';
}

export function scoreDistribution(records,words) {
  const buckets=Array.from({length:25},()=>0);
  let eligible=0;
  for(const {cvss,epss} of records) {
    if(!Number.isFinite(cvss?.score)||!Number.isFinite(epss?.probability))continue;
    const col=Math.max(0,Math.min(4,Math.floor(cvss.score/2)));
    const row=Math.max(0,Math.min(4,Math.floor(epss.probability*5)));
    buckets[row*5+col]++;
    eligible++;
  }
  if(!eligible) return '<p>'+words('Veri yok','Unavailable')+'</p>';
  const max=Math.max(...buckets);
  return '<p class="intel-muted">'+eligible+' '+words('çift puanlı kayıt','records with both scores')+' · '+
    (records.length-eligible)+' '+words('eksik çift','missing one or both scores')+'</p>'+
    '<table class="score-distribution"><caption>EPSS % × CVSS</caption><thead><tr><th scope="col">EPSS</th>'+
    ['0–&lt;2','2–&lt;4','4–&lt;6','6–&lt;8','8–10'].map(label=>'<th scope="col">'+label+'</th>').join('')+
    '</tr></thead><tbody>'+[4,3,2,1,0].map(row=>'<tr><th scope="row">'+(row*20)+'–'+(row===4?'':'&lt;')+((row+1)*20)+'%</th>'+
    buckets.slice(row*5,row*5+5).map(n=>'<td data-band="'+Math.ceil(Math.sqrt(n/max)*4)+'">'+n+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
