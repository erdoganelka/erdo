import test from 'node:test';
import assert from 'node:assert/strict';
import { catchUpNvd, sixHours } from './security-sources.mjs';
import { securityFreshness, securitySeries } from './security-coverage.mjs';
import { freshnessAge } from '../portal/security-format.mjs';
import { securityEdition } from '../scheduler/security-window.mjs';
import scheduler from '../scheduler/worker.mjs';

test('catch-up retains the completed interval on error and resumes without gaps', async () => {
  const start=Date.parse('2026-12-08T04:53:00Z');
  const target=start+8*sixHours;
  const advance=[];
  const empty={totalResults:0,startIndex:0,vulnerabilities:[]};
  let calls=0;
  const result=await catchUpNvd(async () => {
    if (++calls===2) throw Error('provider unavailable');
    return empty;
  },start,target,rows=>advance.push(rows.length));
  assert.deepEqual(result,{cursor:start+2*sixHours,raw:0,failed:true});
  const retry=await catchUpNvd(async (_,url) => {
    const params=new URL(url).searchParams;
    assert.equal(Date.parse(params.get('lastModStartDate')),result.cursor-300000);
    return empty;
  },result.cursor,target,()=>{},1);
  assert.equal(retry.cursor,start+4*sixHours);
  assert.deepEqual(advance,[0]);
});

test('catch-up subdivides oversized responses and verifies both pages', async () => {
  let calls=0;
  const start=Date.parse('2026-12-08T04:53:00Z');
  const cve=id=>({cve:{id}});
  const result=await catchUpNvd(async (_,url) => {
    const index=Number(new URL(url).searchParams.get('startIndex'));
    if (++calls===1) return {totalResults:4001,startIndex:0,vulnerabilities:[]};
    return {totalResults:2,startIndex:index,vulnerabilities:[cve('CVE-2026-100'+index)]};
  },start,start+2*sixHours,rows=>assert.equal(rows.length,2),1);
  assert.deepEqual(result,{cursor:start+sixHours/2,raw:2,failed:false});
  assert.equal(calls,3);
});

test('rolling UTC series use actual publication and KEV dates and distinguish missing from zero', () => {
  const records=[{published:'2026-12-09',modified:'2026-12-10',kev:{added:'2026-12-08'}}];
  const series=key=>securitySeries(records,key,'2026-12-10T02:00:00Z',3,'2026-12-08','2026-12-10');
  assert.deepEqual(series(r=>r.published).map(row=>row.count),[0,1,null]);
  assert.deepEqual(series(r=>r.kev.added).map(row=>row.count),[1,0,null]);
  assert.deepEqual(series(r=>r.published).map(row=>row.complete),[true,true,false]);
});

test('fresh snapshot, failed attempt and stale watermark remain distinct', () => {
  const now=Date.parse('2026-12-10T10:00:00Z');
  const snapshot={updated:'2026-12-10T09:02:00Z',lastFailure:{at:'2026-12-10T09:10:00Z'},sources:{
    nvdChecked:'2026-12-10T09:00:00Z',nvdCursor:'2026-12-08T04:53:00Z',epss:'2026-12-09'
  }};
  const state=securityFreshness(snapshot);
  assert.equal(state.attempted,snapshot.lastFailure.at);
  assert.equal(state.successful,snapshot.sources.nvdChecked);
  assert.equal(freshnessAge(snapshot.updated,now).stale,false);
  assert.equal(freshnessAge(state.watermark,now).stale,true);
  assert.equal(freshnessAge('2026-12-08T10:00:00Z',now).stale,true);
  assert.equal(freshnessAge(undefined,now),null);
});

test('security schedule identifies exact UTC slots and rejects editorial or expired triggers', () => {
  const slot='2026-12-10T14:43:00.000Z';
  const now=Date.parse(slot);
  assert.equal(securityEdition(slot,now+60000),'2026-12-10T14');
  assert.equal(securityEdition(slot,now+5*3600000),null);
  assert.equal(securityEdition(slot.replace(':43',':47'),now+6*60000),null);
  assert.equal(securityEdition(slot,now-1),null);
});

test('the existing Worker routes editorial and security triggers to their own workflows', async context => {
  const now=Date.parse('2026-12-10T14:43:05Z');
  context.mock.method(Date,'now',()=>now);
  context.mock.method(console,'log',()=>{});
  const request=context.mock.method(globalThis,'fetch',async ()=>new Response(null,{status:204}));
  const env={EDITORIAL_DISPATCH_TOKEN:'test-only'};
  await scheduler.scheduled({scheduledTime:now-5000},env);
  assert.match(request.mock.calls[0].arguments[0],/security-refresh\.yml\/dispatches$/);
  assert.deepEqual(JSON.parse(request.mock.calls[0].arguments[1].body),{
    ref:'master',inputs:{scheduled_trigger_at:'2026-12-10T14:43:00.000Z',publish:true}
  });
  context.mock.method(Date,'now',()=>Date.parse('2026-12-10T12:17:05Z'));
  await scheduler.scheduled({scheduledTime:Date.now()-5000},env);
  assert.match(request.mock.calls[1].arguments[0],/portal-edition\.yml\/dispatches$/);
  assert.equal(JSON.parse(request.mock.calls[1].arguments[1].body).inputs.publish,undefined);
});
