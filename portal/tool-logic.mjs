export const maxText = 262144;
export const maxFile = 16 * 1024 ** 2;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const fail = (code='invalid') => { throw new Error(code); };
export function number(value,min,max,integer=false) {
  if (typeof value === 'string' && !value.trim()) fail();
  const n=Number(value);
  if (!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n))) fail();
  return n;
}
function text(value) {
  if (value.length>maxText) fail('size');
  return value;
}
export function ipv4(value) {
  const parts=value.split('.');
  if(parts.length!==4||parts.some(x=>!/^(0|[1-9]\d{0,2})$/.test(x)||Number(x)>255)) fail('ip');
  return parts.reduce((n,x)=>n*256+Number(x),0);
}
const dots = n => [24,16,8,0].map(shift=>(n>>>shift)&255).join('.');
export function subnet(address,cidr) {
  const ip=ipv4(address.trim());
  const prefix=number(String(cidr).trim().replace(/^\//,''),0,32,true);
  const total=2**(32-prefix), network=Math.floor(ip/total)*total, last=network+total-1;
  return {mask:dots(2**32-total),wildcard:dots(total-1),network:dots(network),
    broadcast:prefix<31?dots(last):null,first:dots(network+(prefix<31?1:0)),
    last:dots(last-(prefix<31?1:0)),total,hosts:total-(prefix<31?2:0)};
}
export function ipv6(input) {
  let value=input.toLowerCase();
  if(value.includes('.')){
    const end=value.lastIndexOf(':');
    if(end<0)fail('ip');
    const mapped=ipv4(value.slice(end+1));
    value=value.slice(0,end+1)+(mapped>>>16).toString(16)+':'+(mapped&65535).toString(16);
  }
  const sides=value.split('::');
  if(sides.length>2)fail('ip');
  const left=sides[0]?sides[0].split(':'):[];
  const right=sides[1]?sides[1].split(':'):[];
  const missing=8-left.length-right.length;
  if([...left,...right].some(x=>!/^[0-9a-f]{1,4}$/.test(x)) ||
     (sides.length===1 ? missing!==0 : missing<1))fail('ip');
  return [...left,...Array(missing).fill('0'),...right].map(x=>Number.parseInt(x,16));
}
function compress(parts) {
  let start=-1,length=1;
  for(let i=0;i<parts.length;i++){
    if(parts[i]!==0)continue;
    let end=i;
    while(end<parts.length&&parts[end]===0)end++;
    if(end-i>length){start=i;length=end-i;}
    i=end-1;
  }
  const hex=parts.map(n=>n.toString(16));
  return start<0?hex.join(':'):hex.slice(0,start).join(':')+'::'+hex.slice(start+length).join(':');
}
// Longest-prefix matching. Registry entries with context-dependent reachability remain special.
const v4=[
 ['0.0.0.0/32','unspecified'],['0.0.0.0/8','reserved'],['10.0.0.0/8','private'],
 ['100.64.0.0/10','shared'],['127.0.0.0/8','loopback'],['169.254.0.0/16','linkLocal'],
 ['172.16.0.0/12','private'],['192.0.0.0/24','special'],['192.0.0.9/32','specialGlobal'],['192.0.0.10/32','specialGlobal'],
 ['192.0.2.0/24','documentation'],['192.31.196.0/24','specialGlobal'],['192.52.193.0/24','specialGlobal'],
 ['192.88.99.0/24','special'],['192.168.0.0/16','private'],['192.175.48.0/24','specialGlobal'],
 ['198.18.0.0/15','benchmark'],['198.51.100.0/24','documentation'],['203.0.113.0/24','documentation'],
 ['224.0.0.0/4','multicast'],['240.0.0.0/4','reserved'],['255.255.255.255/32','broadcastType']
];
const v6=[
 ['::/96','reserved'],['::/128','unspecified'],['::1/128','loopback'],['::ffff:0:0/96','mapped'],
 ['64:ff9b::/96','specialGlobal'],['64:ff9b:1::/48','special'],['100::/64','special'],['100:0:0:1::/64','special'],
 ['2001::/23','special'],['2001:1::1/128','specialGlobal'],['2001:1::2/128','specialGlobal'],['2001:1::3/128','specialGlobal'],
 ['2001:2::/48','benchmark'],['2001:3::/32','specialGlobal'],['2001:4:112::/48','specialGlobal'],
 ['2001:20::/28','specialGlobal'],['2001:30::/28','specialGlobal'],['2001:db8::/32','documentation'],
 ['2002::/16','special'],['2620:4f:8000::/48','specialGlobal'],['3fff::/20','documentation'],
 ['5f00::/16','special'],['fc00::/7','private'],['fe80::/10','linkLocal'],['fec0::/10','reserved'],['ff00::/8','multicast'],
 ['2000::/3','global']
];
const as128 = parts => parts.reduce((n,p)=>(n<<16n)|BigInt(p),0n);
const ranges=(entries,convert,bits)=>entries.map(([range,type])=>{
  const [base,prefix]=range.split('/'), shift=BigInt(bits-Number(prefix));
  return {range,type,prefix:Number(prefix),shift,base:convert(base)>>shift};
}).sort((a,b)=>b.prefix-a.prefix);
const r4=ranges(v4,x=>BigInt(ipv4(x)),32),r6=ranges(v6,x=>as128(ipv6(x)),128);
const locate=(value,entries,fallback)=>entries.find(x=>value>>x.shift===x.base)??{type:fallback,range:null};
export function analyzeIp(input) {
  const value=input.trim();
  if(!value.includes(':')){
    const n=ipv4(value);
    return {version:'IPv4',address:dots(n),...locate(BigInt(n),r4,'global')};
  }
  const parts=ipv6(value), match=locate(as128(parts),r6,'reserved');
  const mapped=match.type==='mapped'?dots(parts[6]*65536+parts[7]):null;
  return {version:'IPv6',address:mapped?'::ffff:'+mapped:compress(parts),
    expanded:parts.map(x=>x.toString(16).padStart(4,'0')).join(':'),...match,mapped,
    embeddedType:mapped?analyzeIp(mapped).type:null};
}
export function unbiased(max, random=crypto) {
  const range=2**32;
  const limit=range-range%max;
  const data=new Uint32Array(1);
  do { random.getRandomValues(data); } while(data[0]>=limit);
  return data[0]%max;
}
const sets={upper:'ABCDEFGHIJKLMNOPQRSTUVWXYZ',lower:'abcdefghijklmnopqrstuvwxyz',digits:'0123456789',symbols:'!@#$%^&*()-_=+[]{}:,.?'};
export function passwords(length,count,groups,ambiguous,random=crypto) {
  length=number(length,4,128,true);count=number(count,1,25,true);
  const pools=Object.keys(sets).filter(key=>groups.includes(key))
    .map(key=>ambiguous?sets[key].replace(/[0O1Il|]/g,''):sets[key]);
  if(!pools.length||length<pools.length)fail('groups');
  const alphabet=pools.join('');
  // Rejection sampling gives a uniform distribution over passwords that meet all group requirements.
  return Array.from({length:count},()=>{
    for(let attempt=0;attempt<2048;attempt++){
      const out=Array.from({length},()=>alphabet[unbiased(alphabet.length,random)]).join('');
      if(pools.every(pool=>[...out].some(c=>pool.includes(c))))return out;
    }
    fail('random');
  });
}
export function strength(password) {
  if(!password.length)fail('input');
  if(password.length>512)fail('size');
  const len=[...password].length, lower=password.toLowerCase();
  const repeated=/(.)\1{2,}/u.test(password)||/^(.{1,8})\1+$/u.test(password);
  const common=/password|qwerty|letmein|admin|parola|şifre|iloveyou|welcome|abc123|12345|asdf|654321/u.test(lower);
  let score=len<8?0:len<12?1:len<16?2:len<20?3:4;
  if(new Set(password).size<5&&len<20)score=Math.min(score,1);
  if(repeated)score=Math.max(0,score-1);
  if(common)score=Math.min(score,1);
  return {len,score,repeated,common};
}
export async function sha(input, algorithms) {
  const bytes=typeof input==='string'?encoder.encode(text(input)):input;
  if(bytes.byteLength>maxFile)fail('size');
  const valid=['SHA-256','SHA-384','SHA-512'].filter(name=>algorithms.includes(name));
  if(!valid.length)fail('groups');
  return Promise.all(valid.map(async name=>{
    const digest=new Uint8Array(await crypto.subtle.digest(name,bytes));
    return [name,[...digest].map(n=>n.toString(16).padStart(2,'0')).join('')];
  }));
}
export function json(input,mode,indent) {
  // JSON.parse validates the grammar. Change whitespace only, preserving large number tokens and duplicate keys.
  text(input);
  try { JSON.parse(input); } catch(error) { fail('json:'+String(error.message).match(/(?:position \d+|line \d+ column \d+)/i)?.[0]); }
  if(mode==='validate')return '';
  const tokens=input.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:]+/g);
  if(mode==='minify')return tokens.join('');
  const pad=' '.repeat(number(indent,1,8,true));
  let depth=0,output='';
  const line=()=>'\n'+pad.repeat(depth);
  for(const [i,token] of tokens.entries()){
    const previous=tokens[i-1],next=tokens[i+1];
    if(token==='{'||token==='['){output+=token;depth++;if(next!=='}'&&next!==']')output+=line();}
    else if(token==='}'||token===']'){depth--;if(previous!=='{'&&previous!=='[')output+=line();output+=token;}
    else if(token===',')output+=','+line();
    else output+=token===':'?': ':token;
    if(depth>250||output.length>maxText*4)fail('size');
  }
  return output;
}
export function base64(input,mode,urlSafe=false) {
  text(input);
  if(mode==='encode'){
    const data=encoder.encode(input);
    let binary='';
    for(let i=0;i<data.length;i+=8192)binary+=String.fromCharCode(...data.subarray(i,i+8192));
    const out=btoa(binary);
    return urlSafe?out.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''):out;
  }
  let value=input.replace(/[\t\n\r ]/g,'');
  if(!(urlSafe?/^[\w-]*={0,2}$/:/^[A-Za-z0-9+/]*={0,2}$/).test(value)||
    value.length%4===1||(value.includes('=')&&value.length%4!==0))fail('base64');
  if(urlSafe)value=value.replace(/-/g,'+').replace(/_/g,'/');
  try{
    const binary=atob(value);
    if(btoa(binary).replace(/=+$/,'')!==value.replace(/=+$/,''))fail('base64');
    return decoder.decode(Uint8Array.from(binary,c=>c.charCodeAt(0)));
  }catch{fail('base64');}
}
export const isUuid4 = value => /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value.trim());
export function uuids(count) {
  return Array.from({length:number(count,1,100,true)},()=>crypto.randomUUID());
}
export function urlConvert(input,mode,full=false) {
  text(input);
  try{
    if(mode==='decode')return full?decodeURI(input):decodeURIComponent(input);
    return full?encodeURI(input):encodeURIComponent(input);
  }catch{fail('url');}
}
export const units=Object.freeze({MB:1e6,GB:1e9,TB:1e12,MiB:2**20,GiB:2**30,TiB:2**40});
const toBytes=(value,unit)=>number(value,0.000001,1e9)*(units[unit]??fail('unit'));
export function raid(level,count,capacity,unit) {
  const layouts={0:[2,n=>n,0],1:[2,()=>1,'mirror'],5:[3,n=>n-1,1],6:[4,n=>n-2,2],10:[4,n=>n/2,'pairs']};
  const layout=layouts[level];
  if(!layout)fail('raid');
  const [min,usableDrives,tolerance]=layout;
  count=number(count,min,256,true);
  if(level==='10'&&count%2)fail('raid');
  const drive=toBytes(capacity,unit),raw=count*drive,usable=usableDrives(count)*drive;
  return {min,raw,usable,overhead:raw-usable,tolerance:tolerance==='mirror'?count-1:tolerance};
}
export function backup(size,unit,change,days,frequency,compression,dedupe,overhead,margin) {
  const bytes=toBytes(size,unit);
  days=number(days,1,3650,true);frequency=number(frequency,1,3650,true);
  const fulls=Math.ceil(days/frequency),incrementals=days-fulls;
  const factor=(1-number(compression,0,99)/100)*(1-number(dedupe,0,99)/100);
  const full=bytes*fulls*factor,incremental=bytes*number(change,0,100)/100*incrementals*factor;
  const storage=(full+incremental)*number(overhead,0,100)/100;
  const safety=(full+incremental+storage)*number(margin,0,100)/100;
  return {fulls,incrementals,full,incremental,overhead:storage,margin:safety,total:full+incremental+storage+safety};
}
export function bandwidth(size,unit,speed,speedUnit,efficiency,target,timeUnit) {
  const bytes=toBytes(size,unit),ratio=number(efficiency,1,100)/100;
  const speedFactor={Mbps:1e6,Gbps:1e9}[speedUnit]??fail('unit');
  const theoretical=number(speed,0.000001,1e9)*speedFactor;
  const effective=theoretical*ratio;
  const targetSeconds=number(target,0.000001,1e9)*({s:1,min:60,h:3600}[timeUnit]??fail('unit'));
  return {theoretical,effective,seconds:bytes*8/effective,required:bytes*8/(targetSeconds*ratio)};
}
