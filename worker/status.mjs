import { decode, providers, providerUrl, retainStatus } from './status-data.mjs';

const path = '/api/system-status';
const ttl = 15 * 60_000;
const maxBytes = 768_000;

async function payload(response) {
  if (!response.ok || !response.body) throw Error('Status response unavailable');
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', {fatal:true});
  let length = 0, data = '';
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) throw Error('Status response too large');
      data += decoder.decode(value,{stream:true});
    }
    return JSON.parse(data + decoder.decode());
  } finally { await reader.cancel().catch(()=>{}); }
}

export function statusHandler({fetchSource = fetch, now = Date.now} = {}) {
  let pending;
  let recent;
  const result = (data, state, method, status=200, extra={}) => new Response(method === 'HEAD' ? null : JSON.stringify(data), {
    status,
    headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Status-Cache':state,...extra,
      'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",
      'X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()'}
  });
  const current = data => {
    const age = now()-Date.parse(data?.checkedAt);
    return age >= 0 && age < ttl;
  };
  function originRequest(request, pathname) {
    return new Request(new URL(pathname, request.url), {method:'GET'});
  }
  async function refresh(request, env, cache, key, prior) {
    if (!prior) {
      try { prior = await payload(await env.ASSETS.fetch(originRequest(request,'/status-fallback.json'))); }
      catch { prior = {results:[]}; }
    }
    const checkedAt = new Date(now()).toISOString();
    const results = await Promise.all(providers.map(async provider => {
      let row;
      try {
        const response = await fetchSource(providerUrl(provider), {
          redirect:'manual',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}
        });
        row = {source:provider.name,ok:true,incidents:decode(provider,await payload(response))};
      } catch { row = {source:provider.name,ok:false,incidents:[]}; }
      return retainStatus(row,prior.results?.find(item=>item.source===provider.name),checkedAt,prior.checkedAt);
    }));
    const data = {checkedAt,results};
    recent = data;
    try {
      await cache.put(key,Response.json(data,{headers:{'Cache-Control':'public, max-age=604800'}}));
    } catch {}
    return data;
  }
  return async function handle(request,env,cache) {
    const url = new URL(request.url);
    if (url.pathname !== path) return env.ASSETS.fetch(request);
    if (url.search) return result({error:'Unexpected query'},'rejected',request.method,400);
    if (!['GET','HEAD'].includes(request.method)) return result({error:'Unsupported method'},'rejected',request.method,405,{Allow:'GET, HEAD'});
    if (current(recent)) return result(recent,'memory',request.method);
    const key = originRequest(request,'/api/system-status-cache-v1');
    let prior;
    try {
      const hit = await cache.match(key);
      if (hit) prior = await payload(hit);
    } catch {}
    if (current(prior)) return result(prior,'hit',request.method);
    if (current(recent)) return result(recent,'memory',request.method);
    const joined = Boolean(pending);
    if (!pending) pending = refresh(request,env,cache,key,prior ?? recent).finally(()=>{pending=undefined;});
    return result(await pending,joined?'coalesced':'miss',request.method);
  };
}

const handle = statusHandler();
export default {fetch: (request,env) => handle(request,env,caches.default)};
