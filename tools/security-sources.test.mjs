import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { epssScores, nvdWindow } from './security-sources.mjs';
import { enrichFromAdvisories } from './security-refresh.mjs';

test('NVD rejects incomplete and inconsistent pagination without returning partial data', async()=>{
  const cursor=Date.parse('2026-12-07T10:00:00Z');
  const first={startIndex:0,totalResults:2,vulnerabilities:[{cve:{id:'CVE-2026-1234'}}]};
  let calls=0;
  const get=async(_,url)=>{
    assert.equal(new URL(url).searchParams.get('startIndex'),String(calls));
    return calls++===0?first:{startIndex:1,totalResults:3,vulnerabilities:[]};
  };
  await assert.rejects(nvdWindow(get,cursor,cursor+3600000),/Invalid NVD page/);
});

test('EPSS accepts scientific notation and excludes global rows from the staged score map',()=>{
  const officialDay='2026-12-07';
  const text='#model_version:v1,score_date:2026-12-07T12:00:00Z\ncve,epss,percentile\n'+
    Array.from({length:100_000},(_,index)=>'CVE-2026-'+(1000+index)+',0.001,4e-05').join('\n');
  const bytes=gzipSync(text);
  const result=epssScores(bytes,new Set(['CVE-2026-1000']),officialDay);
  assert.deepEqual([...result.scores.values()],[{date:officialDay,probability:0.001,percentile:0.00004}]);
  assert.throws(()=>epssScores(bytes,new Set(['CVE-2026-1000']),'2026-12-08'),/date/);
});

test('Advisory enrichment requires exact CVE and explicit affected scope',()=>{
  const records=[{id:'CVE-2026-1000',products:[]},{id:'CVE-2026-1001',products:[]}];
  const detail={url:'https://access.redhat.com/security/updates',vendor:'red_hat',cves:records.map(r=>r.id),
    scopes:[{product:'server',affected:'rhel:server',context:'CVE-2026-1000'},{product:'client',fixed:'4',context:'CVE-2026-1001'}]};
  const result=enrichFromAdvisories(records,{sources:{red_hat:{records:[detail]}}});
  assert.deepEqual(result[0].advisoryAttribution.products,['server']);
  assert.equal(result[1].advisoryAttribution,undefined);
});
