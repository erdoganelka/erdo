import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { draftBatch } from './draft-news.mjs';
import { NewsError } from './news-fetch.mjs';
import { mediaSelection } from './automation/media-selection.mjs';
import { githubRadar, statusRadar, videoRadar } from './automation/radars.mjs';
import { canonicalUrl, fingerprint, readJson, repo, save, state } from './automation/state.mjs';
import { publicationPlan } from './automation/publication.mjs';
import { prepareEdition } from './automation/edition.mjs';

const started=performance.now();
const args=new Set(process.argv.slice(2));
const scope=process.argv[2]??'all';
if (!['all','core','editorial-test','news','news-videos','security','system','github','videos'].includes(scope)) throw Error('Unsupported automation scope.');
const full=scope==='all';
const core=full||scope==='core';
const editorialTest=scope==='editorial-test';
const collectsNews=core||editorialTest||['news','news-videos','security'].includes(scope);
const run=promisify(execFile);
const baseline=await readJson(repo,'content/approved-news.json');
const approvedVideos=await readJson(repo,'content/videos.json');
const approvedStatus=await readJson(repo,'content/status-snapshot.json');
const releaseFingerprint=fingerprint([baseline,approvedVideos,approvedStatus]);
const initial=await readJson(state,'release-report-'+scope+'.json',{});
const offline=args.has('--reuse-collection');
const preparePublication=args.has('--prepare-publication');
if (preparePublication && !core) throw Error('Publication preparation requires core or all scope.');
const tasks={};
const summary={scope,mode:'review-only',sources:{},providerFailures:[],productionBuild:'not-run'};
const result=await readJson(state,'portal-news.json',{articles:[]});

async function collector(file, options=[]) {
  try {
    const response=await run(process.execPath,[file,...options],{
      cwd:fileURLToPath(repo),env:{...process.env,PORTAL_AUTOMATION_STATE:fileURLToPath(state)},
      timeout:45000, maxBuffer:300000
    });
    const states=response.stdout.trim().split(/\r?\n/).filter(line=>/^[a-zA-Z0-9 ._/-]+: [a-zA-Z0-9 ()-]+$/.test(line));
    const lastLine = response.stdout.trim().split(/\r?\n/).at(-1);
    const counts = file === 'tools/collect-news.mjs' && lastLine?.startsWith('{') ? JSON.parse(lastLine) : undefined;
    return {ok:true,states,...(counts ? {discovered:counts.discovered, unique:counts.fresh,providers:counts.sources} : {})};
  }catch(error){
    const states = (error.stdout ?? '').trim().split(/\r?\n/).filter(line=>/^[a-zA-Z0-9 ._/-]+: [a-zA-Z0-9 ()-]+$/.test(line));
    return {ok:false,states:states.length ? states : ['Collector failed; existing archive preserved']};
  }
}

if (!offline && !editorialTest) {
  if(collectsNews){
    tasks.news=args.has('--reuse-news')?Promise.resolve({ok:result.articles.length>0,states:[]}):
      collector('tools/collect-news.mjs',[core?'all':scope==='security'?'security':'general']);
  }
  if(core||scope==='system')tasks.status=collector('tools/collect-status.mjs').then(async result=>({ ...result,providers:await statusRadar() }));
  if(full||scope==='github')tasks.github=githubRadar().then(data=>({ok:data.results.some(item=>item.state!=='unavailable'),repositories:data.results}));
  if(full||scope==='videos'||scope==='news-videos')tasks.videos=videoRadar().then(data=>({
    ok:data.results.some(item=>item.state==='ok'),approved:data.approved,candidates:data.newCandidates,channels:data.results
  }));
  for(const [key,task] of Object.entries(tasks)) task.catch(()=>{});
  for(const [key,task] of Object.entries(tasks)){
    try{const value=await task;summary.sources[key]=value;if(!value.ok)summary.providerFailures.push(key);}
    catch{summary.providerFailures.push(key);summary.sources[key]={ok:false};}
  }
}
const raw=editorialTest ? await readJson(repo,'content/editorial-test-sources.json')
  : await readJson(state,'portal-news.json',{articles:[]});
if (editorialTest) summary.sources.editorialEvidence={ok:true,records:raw.articles.length};
if (collectsNews && !editorialTest && !offline && raw.articles.length) {
  const groups = {
    security: raw.articles.filter(item => item.category === 'security'),
    ai: raw.articles.filter(item => item.category === 'ai'),
    cloud: raw.articles.filter(item => ['cloud','guides'].includes(item.category))
  };
  await save('editorial-radar.json', {asOf:raw.collectedAt, reviewStatus:'pending-review',groups});
  summary.editorialRadar=Object.fromEntries(Object.entries(groups).map(([name,records])=>[name,records.length]));
}
const published=new Set(baseline.articles.map(item=>canonicalUrl(item.sourceUrl)));
const publishedIds=new Set(baseline.articles.map(item=>item.id));
const cves=new Set(baseline.articles.flatMap(item=>item.cve?[item.cve]:[]));
const available=raw.articles.filter(item=>!publishedIds.has(item.id)&&!published.has(canonicalUrl(item.sourceUrl))&&!cves.has(item.cve));
const cached=await readJson(state,'editorial-drafts.json',{records:[]});
const fixture=args.has('--fixture');
const confirmedFree=args.has('--confirm-groq-free');
const mode=fixture?'fixture':confirmedFree&&process.env.GROQ_API_KEY?'groq-draft':'disabled';
const byId=new Map(cached.records.map(item=>[item.id,item]));
const digestFor=item=>fingerprint([mode,editorialTest,item.sourceUrl,item.publishedAt,item.title.en,item.evidence,item.cve,item.severity,item.exploited]);
summary.editorial={mode,sourceRecords:raw.articles.length,unpublished:available.length,attempted:0,drafts:0,requests:0};
if (confirmedFree && !fixture && !process.env.GROQ_API_KEY) summary.editorial.blocker='GROQ_API_KEY is not configured';
const pixabayRequested=args.has('--confirm-pixabay-free') && !fixture;
const pixabayKey=pixabayRequested ? process.env.PIXABAY_API_KEY : undefined;
summary.media={provider:'pixabay',enabled:Boolean(pixabayKey),requests:0,downloads:0};
if (preparePublication && !offline && !fixture) {
  const collection = summary.sources.news;
  const healthy=new Set(collection?.states.filter(line=>line.includes(': ok (')).map(line=>line.split(':')[0]));
  summary.automatedEdition=collection?.ok && healthy.size
    ? await prepareEdition(raw.articles.filter(item=>healthy.has(item.sourceId)),baseline,
      {groq:confirmedFree?process.env.GROQ_API_KEY:undefined,pixabay:pixabayKey,sourceCheckAt:raw.collectedAt,commons:true,
        pexels:args.has('--confirm-pexels-free')?process.env.PEXELS_API_KEY:undefined,
        allowTextOnly:args.has('--canary-text-only')})
    : {candidates:0,published:false,reason:'source-outage'};
  summary.automatedEdition.unavailableCandidates=raw.articles.filter(item=>!healthy.has(item.sourceId))
    .map(item=>({id:item.id,source:item.sourceId,state:'rejected',code:'source_unavailable'}));
} else if (collectsNews && mode!=='disabled' && !offline) {
  const candidates=available.filter(item=>(scope!=='security'||item.category==='security')&&
    (!['news','news-videos'].includes(scope)||item.category!=='security')&&(fixture||item.evidence)&&
    byId.get(item.id)?.fingerprint!==digestFor(item)).slice(0,3);
  if(candidates.length){
    summary.editorial.attempted=candidates.length;
    const drafts=[];
    const responseStats=response=>{
      const limits=Object.fromEntries(['requests','tokens'].flatMap(unit=>{
        const value=response.headers.get('x-ratelimit-limit-'+unit);
        return /^\d+$/.test(value??'') ? [[unit,Number(value)]] : [];
      }));
      (summary.editorial.responses??=[]).push({status:response.status,limits});
    };
    for (const batch of editorialTest && !fixture ? candidates.map(item=>[item]) : [candidates]) {
      try {
        if(!fixture)summary.editorial.requests++;
        drafts.push(...await draftBatch(batch,{fixture,confirmedFree,key:process.env.GROQ_API_KEY,
          fullArticle:editorialTest&&!fixture,onResponse:responseStats,
          onUsage:tokens=>{summary.editorial.totalTokens=(summary.editorial.totalTokens??0)+tokens;}}));
      } catch (error) {
        summary.editorial.failed=(summary.editorial.failed??0)+batch.length;
        (summary.editorial.errors??=[]).push(error instanceof NewsError ? error.message : 'Invalid provider payload');
      }
    }
    if (summary.editorial.failed) summary.providerFailures.push('editorial');
    const drafted=candidates.filter(item=>drafts.some(draft=>draft.id===item.id));
    if (drafted.length) {
      const media=await mediaSelection(drafted,baseline.articles,editorialTest?undefined:pixabayKey);
      Object.assign(summary.media,media.stats);
      for(const [i,item] of drafted.entries()){
        const draft=drafts.find(entry=>entry.id===item.id);
        const asset=media.selected[i];
        const {reviewCandidate,...display}=asset;
        const {evidence,mediaTopic,...facts}=item;
        const saved={
          fingerprint:digestFor(item),origin:mode,reviewStatus:'pending-review',id:item.id,
          format:editorialTest&&!fixture?'full-article':undefined,
          sourceFacts:{...facts,evidence},
          article:{...facts,origin:mode,reviewStatus:'pending-review',slug:'source-'+item.id,
            title:{tr:draft.titleTr,en:draft.titleEn??item.title.en},summary:{tr:draft.summaryTr,en:draft.summaryEn},
            body:{tr:draft.bodyTr,en:draft.bodyEn},media:[display]},
          reviewCandidate:reviewCandidate??null
        };
        byId.set(item.id,saved);
      }
      summary.editorial.drafts=drafts.length;
      await save('editorial-drafts.json',{records:[...byId.values()].slice(-90)});
    }
  }
}
if (editorialTest) {
  const ready=available.filter(item=>{
    const draft=byId.get(item.id);
    return draft?.format==='full-article' && draft.origin==='groq-draft' && draft.fingerprint===digestFor(item);
  });
  const hasImage=item=>{
    const file=byId.get(item.id)?.reviewCandidate?.file;
    return /^[a-f0-9]{16}-\d+\.webp$/.test(file??'') && existsSync(new URL('review-media/'+file,state));
  };
  if (pixabayKey && !offline) {
    const media=await mediaSelection(ready.filter(item=>!hasImage(item)),baseline.articles,pixabayKey);
    Object.assign(summary.media,media.stats);
    for (const item of media.selected) {
      if (item.reviewCandidate) byId.get(item.articleId).reviewCandidate=item.reviewCandidate;
    }
    if (media.stats.downloads) await save('editorial-drafts.json',{records:[...byId.values()].slice(-90)});
  }
  summary.editorial.readyForReview=ready.length;
  summary.media.readyForReview=ready.filter(hasImage).length;
}

const {approved,...proposal}=publicationPlan(baseline,[...byId.values()],initial.publication?.fingerprint);
summary.publication={approvedBaseline:baseline.articles.length,...proposal,fixturesEligible:0,writeProduction:false};
if (proposal.change==='review-required') await save('publication-proposal.json',{
  base: releaseFingerprint, digest: proposal.fingerprint, records: approved
});
if(full||args.has('--build')){
  await run(process.execPath,['tools/site.mjs','--build'],{cwd:fileURLToPath(repo),timeout:30000,maxBuffer:200000});
  summary.productionBuild='pass';
}
const beforeWrite=fingerprint(await Promise.all(['approved-news.json','videos.json','status-snapshot.json'].map(path=>readJson(repo,'content/'+path))));
if(beforeWrite!==releaseFingerprint)throw Error('Production content changed during dry run.');
summary.elapsedMs=Math.round(performance.now()-started);
await save('release-report-'+scope+'.json',summary);
console.log(JSON.stringify(summary,null,2));
