import { duplicate, sourceIssue } from './editorial-quality.mjs';
import { rankTopics, sameEvent } from './topics.mjs';

export function reasonCode(reason) {
  if (reason==='source-freshness') return 'stale';
  if (reason==='source-metadata') return 'invalid_metadata';
  if (reason==='source-evidence') return 'insufficient_evidence';
  if (/unsupported|wrong-date|attribution|uncertainty|number-mismatch/.test(reason)) return 'unsupported_claim';
  if (/image|permission/.test(reason)) return 'source_policy';
  if (reason==='editorial-budget') return 'low_editorial_relevance';
  return 'validation_failure';
}

export function screenTopics(raw, baseline, now, limit=3, priorIssue=()=>null) {
  const decisions=raw.map(item=>({id:item.id,source:item.sourceId,state:'queued',code:null,detail:null}));
  const byItem=new Map(raw.map((item,i)=>[item,decisions[i]]));
  const set=(item,state,code,detail)=>Object.assign(byItem.get(item),{state,code,detail});
  const pool=raw.filter(item=>{
    const issue=sourceIssue(item,now);
    if (issue==='source-metadata'||issue==='source-freshness') {
      set(item,'rejected',reasonCode(issue),issue);return false;
    }
    if (duplicate(item,baseline)) {
      set(item,'rejected','duplicate','already-published');return false;
    }
    const previous=priorIssue(item);
    if(previous) {set(item,'rejected',reasonCode(previous),'prior:'+previous);return false;}
    if (/(?:^(?:\[.*?\]\s*)?(?:how to|nasıl|tips for|beginner.s guide)\b|\b(?:pratik yolu|kullanım alışkanlıklarınıza göre)\b)/i.test(item.sourceHeadline??'') &&
      !/\b(?:launch|release|announce|roll.?out|patch|duyur|yayın)\w*/i.test(item.sourceHeadline??'')) {
      set(item,'rejected','low_editorial_relevance','evergreen-guide');return false;
    }
    return true;
  });
  const ranked=rankTopics(pool,now);
  const candidates=[];
  for(const item of pool) {
    const lead=ranked.find(row=>row.id===item.id&&row.sourceId===item.sourceId);
    if (!lead) {
      if(ranked.some(row=>sameEvent(row,item))) set(item,'rejected','duplicate','same-event');
      else if(item.discoveryOnly) set(item,'rejected','source_policy','discovery-only-without-corroborated-evidence');
      else set(item,'rejected','insufficient_evidence','no-usable-primary-excerpt');
      continue;
    }
    const issue=sourceIssue(lead,now);
    if(issue){set(item,'rejected',reasonCode(issue),issue);continue;}
    candidates.push({item,lead});
  }
  const selected=[];
  const recent=baseline.slice(-8);
  while(candidates.length){
    const score=({lead})=>lead.topicScore-7*selected.filter(x=>x.category===lead.category).length-
      4*selected.filter(x=>(x.publisherGroup??x.sourceId)===(lead.publisherGroup??lead.sourceId)).length-
      1.5*recent.filter(x=>x.category===lead.category).length+
      (lead.sourceLanguage==='tr'&&!lead.discoveryOnly?2:0);
    candidates.sort((a,b)=>score(b)-score(a)||b.lead.publishedAt.localeCompare(a.lead.publishedAt)||a.lead.id.localeCompare(b.lead.id));
    const {item,lead}=candidates.shift();
    if(duplicate(lead,selected)){set(item,'rejected','duplicate','same-event');continue;}
    if(selected.length>=limit){set(item,'deferred','low_editorial_relevance','edition-limit');continue;}
    selected.push(lead);
    set(item,'selected',null,null);
  }
  return {selected,decisions};
}
