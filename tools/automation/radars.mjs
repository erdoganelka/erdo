import { requestClient } from '../news-fetch.mjs';
import { readJson, repo, save, state } from './state.mjs';

const headers = { 'User-Agent': 'erdoganozdemir-technology-portal/1.0', Accept: 'application/json' };
const now = () => new Date().toISOString();
const json = async (request, url, extra = {}) => JSON.parse(await request(url, {
  headers: { ...headers, ...extra }, redirect: 'error'
}));

async function retain(file, results, seed = []) {
  const {records: old} = await readJson(state, file, {records: seed});
  const byId = new Map(old.map(record => [record.id, record]));
  for (const item of results.flatMap(result => result.records)) byId.set(item.id, item);
  const records = [...byId.values()].sort((a, b) =>
    (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || a.id.localeCompare(b.id)).slice(0, 100);
  await save(file, { checkedAt: now(), results: results.map(({source,state}) => ({source,state})), records });
  return { records, results: results.map(({source,state,records}) => ({source,state,count:records.length})) };
}

export async function githubRadar() {
  const request = requestClient({ requests: 12 });
  const token = process.env.GITHUB_TOKEN;
  const repositories = ['nodejs/node','microsoft/TypeScript','cloudflare/workers-sdk'];
  const results = await Promise.all(repositories.map(async source => {
    try {
      const url = 'https://api.github.com/repos/' + source;
      const authorization = token ? { Authorization: 'Bearer ' + token } : {};
      const data = await json(request,url, authorization);
      if (data.full_name.toLowerCase() !== source.toLowerCase() || data.private) throw Error('unexpected repository');
      const release = await json(request,url+'/releases/latest', authorization).catch(()=>null);
      const records = [{
        id:source, sourceUrl:data.html_url, stars:data.stargazers_count,
        lastPushAt:data.pushed_at, archived:data.archived,
        release: release && !release.draft && !release.prerelease ? {
          id:release.id, tag:release.tag_name, title:release.name, publishedAt:release.published_at, sourceUrl:release.html_url
        } : null
      }];
      if (!release) {
        const previous = await readJson(state,'github-radar.json',{records:[]});
        records[0].release = previous.records.find(item=>item.id===source)?.release ?? null;
      }
      return {source,state:release?'ok':'release-unavailable',records};
    } catch { return {source,state:'unavailable',records:[]}; }
  }));
  return retain('github-radar.json', results);
}

const channels = [
  ['Google','UCK8sQmJBp8GCxrOtXWBpyEA','@Google','ai'],
  ['NVIDIA','UCHuiy8bXnmK5nisYHUd1J5g','@NVIDIA','ai'],
  ['Apple','UCE_M8A5yxnLfW0KghEeajjw','@Apple','cloud'],
  ['Microsoft','UCFtEEv80fQVKkD4h1PF-Xqw','@Microsoft','cloud']
];

function atomEntries(payload, channelId, publisher, handle, category) {
  if (!/<feed(?:\s|>)/i.test(payload)) throw Error('expected Atom feed');
  return Array.from(payload.matchAll(/<entry>([\s\S]*?)<\/entry>/g), ([,item]) => {
    const title = item.match(/<title>([^<]+)<\/title>/)?.[1];
    const id = item.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1];
    const owner = item.match(/<yt:channelId>([^<]+)<\/yt:channelId>/)?.[1];
    const publishedAt = item.match(/<published>([^<]+)<\/published>/)?.[1];
    if (!id || !title || owner !== channelId || !Number.isFinite(Date.parse(publishedAt)) || Date.parse(publishedAt)>Date.now()) return null;
    return {
      id, provider:'youtube', publisher, channelId, channelUrl:'https://www.youtube.com/'+handle,
      sourceUrl:'https://www.youtube.com/watch?v='+id, videoEmbedUrl:'https://www.youtube-nocookie.com/embed/'+id,
      title:{en:title.replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#39;',"'"),tr:null},
      publishedAt, category, reviewStatus:'pending-review', licenseVerificationStatus:'pending', thumbnail:null
    };
  }).filter(Boolean).slice(0,4);
}

export async function videoRadar({ youtube = false } = {}) {
  const request = requestClient({ requests: 11 });
  const catalog = await readJson(repo,'content/videos.json');
  const previous = await readJson(state,'video-candidates.json',{records:[]});
  const results = await Promise.all(channels.map(async ([source,id,handle,category]) => {
    try {
      const payload = await request('https://www.youtube.com/feeds/videos.xml?channel_id='+id);
      return {source,state:'ok',records:atomEntries(payload,id,source,handle,category)};
    } catch { return {source,state:'unavailable',records:[]}; }
  }));
  const records = results.flatMap(result=>result.records);
  const old = new Map(previous.records.map(item=>[item.id,item]));
  for (const item of records) {
    const prior = old.get(item.id);
    if (prior?.licenseVerificationStatus === 'verified') {
      item.licenseVerificationStatus = 'verified';
      item.license = prior.license;
    }
    if (prior?.durationSeconds) item.durationSeconds = prior.durationSeconds;
  }
  for (const item of records.filter(candidate=>candidate.licenseVerificationStatus==='pending').slice(0,2)) {
    try {
      const oembed = await json(request,'https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(item.sourceUrl));
      if (oembed.author_url?.replace(/\/$/,'').toLowerCase()===item.channelUrl.toLowerCase() &&
          oembed.html?.includes('/embed/'+item.id)) {
        item.licenseVerificationStatus='verified';
        item.license='Publisher-enabled YouTube playback only';
      }
    } catch {}
  }
  if (youtube && process.env.YOUTUBE_DATA_API_KEY && records.length) {
    try {
      const ids = new Map(records.map(item => [item.id,item]));
      const url = new URL('https://www.googleapis.com/youtube/v3/videos');
      url.searchParams.set('part','contentDetails,status,snippet');
      url.searchParams.set('id',[...ids.keys()].join(','));
      const response = await json(request,url.href,{'X-Goog-Api-Key':process.env.YOUTUBE_DATA_API_KEY});
      for (const entry of response.items) {
        const item = ids.get(entry.id);
        if (!item || entry.snippet.channelId!==item.channelId) continue;
        const duration=entry.contentDetails.duration.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
        if (duration) item.durationSeconds=Number(duration[1]??0)*3600+Number(duration[2]??0)*60+Number(duration[3]??0);
        item.licenseVerificationStatus=entry.status.embeddable?'verified':'denied';
        if(entry.status.embeddable)item.license='Publisher-enabled YouTube playback only';
      }
    } catch { results.push({source:'YouTube Data API',state:'unavailable',records:[]}); }
  }
  const seed = catalog.videos.map(item=>({...item,id:new URL(item.sourceUrl).searchParams.get('v'),reviewStatus:'published-reference'}));
  for (const result of results) result.records=result.records.filter(item=>!seed.some(approved=>approved.id===item.id));
  const report=await retain('video-candidates.json',results,seed);
  return {...report,approved:catalog.videos.length,newCandidates:report.records.filter(item=>item.reviewStatus==='pending-review').length};
}

export async function statusRadar() {
  const request = requestClient({ requests: 10 });
  const notices = [
    ['AWS','https://status.aws.amazon.com/rss/all.rss','https://health.aws.amazon.com/health/status'],
    ['Azure','https://azure.status.microsoft/en-us/status/feed/','https://azure.status.microsoft/en-us/status/'],
    ['Microsoft 365 / Teams','https://status.cloud.microsoft/Office','https://status.cloud.microsoft/Office']
  ];
  const snapshots = await readJson(state,'portal-status.json',{results:[]});
  const sources = await Promise.all(notices.map(async ([source,endpoint,sourceUrl]) => {
    try {
      const text=await request(endpoint);
      if(source!=='Microsoft 365 / Teams' && !/<(?:rss|feed)(?:\s|>)/i.test(text)) throw Error('unexpected feed');
      const notices=Array.from(text.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi),([,entry])=>{
        const title=entry.match(/<title>([\s\S]*?)<\/title>/i)?.[1].replace(/<!\[CDATA\[|\]\]>/g,'').trim();
        const publishedAt=entry.match(/<pubDate>([^<]+)<\/pubDate>/i)?.[1];
        const link=entry.match(/<link>([^<]+)<\/link>/i)?.[1];
        return title&&/^https:\/\//.test(link??'')&&Number.isFinite(Date.parse(publishedAt))
          ? {title:title.slice(0,350),sourceUrl:link,publishedAt} : null;
      }).filter(Boolean).slice(0,5);
      return {source,sourceUrl,state:'unknown',reachable:true,checkedAt:now(),notices};
    } catch { return {source,sourceUrl,state:'provider-unavailable',reachable:false,checkedAt:now(),notices:[]}; }
  }));
  for (const [source,origin] of [['Cloudflare Status','https://www.cloudflarestatus.com'],['GitHub Status','https://www.githubstatus.com']]) {
    const checked = snapshots.results.find(item=>item.source===source);
    let signal=null;
    try { signal=await json(request,origin+'/api/v2/status.json'); } catch {}
    const open=checked?.ok&&checked.incidents.some(item=>!item.incident.resolved);
    sources.push({source,sourceUrl:origin,state:!signal?'provider-unavailable':open?'confirmed-incident':
      checked?.ok&&signal.status?.indicator==='none'?'operational':'unknown',checkedAt:now()});
  }
  const google=snapshots.results.find(item=>item.source==='Google Cloud Service Health');
  sources.push({source:'Google Cloud Service Health',sourceUrl:'https://status.cloud.google.com/',
    state:!google?.ok?'provider-unavailable':google.incidents.some(item=>!item.incident.resolved)?'confirmed-incident':'unknown',
    checkedAt:now()});
  const previous=await readJson(state,'status-radar.json',{sources:[]});
  for (const item of sources) {
    const old=previous.sources.find(candidate=>candidate.source===item.source);
    if (item.state==='provider-unavailable' && old?.reachable) item.lastKnown={checkedAt:old.checkedAt,state:'stale',notices:old.notices};
    if (item.state==='provider-unavailable' && old?.lastKnown) item.lastKnown=old.lastKnown;
  }
  await save('status-radar.json',{checkedAt:now(),sources});
  return sources.map(({source,state,notices})=>({source,state,notices:notices?.length??0}));
}
