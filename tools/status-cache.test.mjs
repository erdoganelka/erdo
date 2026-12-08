import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statusHandler } from '../worker/status.mjs';

const fallback = JSON.parse(readFileSync(new URL('../content/status-snapshot.json', import.meta.url)));
const request = new Request('https://portal.example/api/system-status');
const env = {ASSETS:{fetch:async input => {
  assert.equal(new URL(input.url).pathname,'/status-fallback.json');
  return Response.json(fallback);
}}};

test('Status cache coalesces misses, distinguishes empty feed and preserves success on failure', async () => {
  const store = new Map();
  const cache = {match:async key=>store.get(key.url)?.clone(),
    put:async (key,value)=>{store.set(key.url,value.clone());}};
  let time=Date.parse('2026-12-07T16:00:00Z'), calls=0, fail=false;
  const options={now:()=>time,fetchSource:async url=>{
    calls++;
    if(fail) throw Error('provider unavailable');
    return Response.json(url.includes('status.cloud.google.com')?[]:{incidents:[]});
  }};
  const handle=statusHandler(options);
  const replies=await Promise.all(Array.from({length:6},()=>handle(request,env,cache)));
  assert.deepEqual(replies.map(r=>r.headers.get('X-Status-Cache')),['miss','coalesced','coalesced','coalesced','coalesced','coalesced']);
  assert.equal(calls,3);
  const initial=await replies[0].json();
  assert.ok(initial.results.every(row=>row.ok&&row.incidents.length===0));
  const cold=statusHandler(options);
  assert.equal((await cold(request,env,cache)).headers.get('X-Status-Cache'),'hit');
  assert.equal(calls,3);
  time+=15*60_000;
  fail=true;
  const failed=await (await cold(request,env,cache)).json();
  assert.ok(failed.results.every(row=>!row.ok&&row.lastKnown.checkedAt===initial.checkedAt&&row.checkedAt!==initial.checkedAt));
  assert.equal(calls,6);
  store.clear();
  const afterEviction=await (await statusHandler(options)(request,env,cache)).json();
  assert.ok(afterEviction.results.every(row=>!row.ok&&row.lastKnown.checkedAt===fallback.checkedAt));
  assert.equal((await handle(new Request(request.url+'?target=https://example.com'),env,cache)).status,400);
  assert.equal((await handle(new Request(request.url,{method:'POST'}),env,cache)).status,405);
});
