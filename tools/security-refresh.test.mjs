import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decode, retainStatus } from './collect-status.mjs';
import { mergeSecurityDelta } from './security-refresh.mjs';

const snapshot = JSON.parse(readFileSync(new URL('../content/security-snapshot.json', import.meta.url)));
const id = snapshot.records.find(row => row.kev).id;
const delta = (description, lastModified) => ({cve:{
  id,lastModified,published:'2026-12-04T12:00:00Z',descriptions:[{lang:'en',value:description}]
}});

test('NVD overlap keeps all IDs and retains KEV and EPSS', () => {
  const records = mergeSecurityDelta(snapshot,[
    delta('Updated source', '2026-12-07T14:00:00Z'),
    delta('Old overlap', '2026-12-07T12:00:00Z')
  ]);
  assert.deepEqual(records.map(row=>row.id).sort(),snapshot.records.map(row=>row.id).sort());
  const row=records.find(row=>row.id===id);
  const before=snapshot.records.find(row=>row.id===id);
  assert.equal(row.description,'Updated source');
  assert.deepEqual(row.kev,before.kev);
  assert.deepEqual(row.epss,before.epss);
  assert.deepEqual(mergeSecurityDelta({records},[delta('Updated source','2026-12-07T14:00:00Z')]),records);
  assert.throws(()=>mergeSecurityDelta(snapshot,[],[]),/Invalid KEV/);
  assert.throws(()=>mergeSecurityDelta(snapshot,[delta('Bad timestamp','invalid')]),/Invalid NVD/);
});

test('An unavailable status source retains its last success through consecutive failures', () => {
  const success='2026-12-07T12:00:00Z';
  const prior={ok:true,incidents:[]};
  const failure={ok:false,incidents:[]};
  const first=retainStatus(failure,prior,'2026-12-07T12:15:00Z',success);
  const second=retainStatus(failure,first,'2026-12-07T12:30:00Z');
  assert.deepEqual(second.lastKnown,{checkedAt:success,incidents:[]});
  assert.equal(second.checkedAt,'2026-12-07T12:30:00Z');
  assert.deepEqual(retainStatus(prior,second,'2026-12-07T12:45:00Z'),{...prior,checkedAt:'2026-12-07T12:45:00Z'});
});

test('A complete KEV refresh and EPS scores preserve known IDs and newer scores', () => {
  const old = {id,description:'NVD record',descriptionSource:'NIST NVD',references:[],
    kev:{vendor:'Old vendor'},epss:{date:'2026-12-07',probability:0.1,percentile:0.5}};
  const kev = [{cveID:id,vendorProject:'New vendor',product:'Product',dateAdded:'2026-12-07'}];
  const older = new Map([[id,{date:'2026-12-06',probability:0,percentile:0}]]);
  const [row] = mergeSecurityDelta({records:[old]},[],kev,older);
  assert.equal(row.id,id);
  assert.equal(row.description,old.description);
  assert.equal(row.kev.vendor,'New vendor');
  assert.deepEqual(row.epss,old.epss);
});

test('Google incident IDs preserve case, invalid feeds fail and empty incident feeds are valid', () => {
  const google={type:'google',name:'Google Cloud Service Health',origin:'https://status.cloud.google.com'};
  const row={id:'Xs2XTHzAVC9YnafnPyzj',external_desc:'Service disruption',begin:'2026-12-07T11:00:00Z',
    modified:'2026-12-07T12:00:00Z',most_recent_update:{status:'SERVICE_DISRUPTION'},uri:'incidents/Xs2XTHzAVC9YnafnPyzj'};
  assert.equal(decode(google,[row])[0].id,row.id);
  assert.equal(decode(google,[row])[0].incident.resolved,false);
  assert.deepEqual(decode(google,[]),[]);
  assert.throws(()=>decode(google,{}),/Invalid incident feed/);
  assert.throws(()=>decode(google,[{...row,uri:'https://example.com/'}]),/Unexpected incident URL/);
});
