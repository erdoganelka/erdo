import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applicability,attribution,defensiveUrl,normalize,selectCvss} from './security-data.mjs';
import {probabilityLabel} from '../portal/security-format.mjs';
const raw=(id,lastModified,description)=>({cve:{id,lastModified,descriptions:[{lang:'en',value:description}]}});
const metric=(source,type,version,baseScore)=>({source,type,cvssData:{version,baseScore,baseSeverity:'HIGH',vectorString:'test'}});
test('CVSS uses explicit version, primary source and NVD tie-break',()=>{
  const cvss=selectCvss({cvssMetricV31:[metric('nvd@nist.gov','Primary','3.1',9)],cvssMetricV40:[metric('vendor','Secondary','4.0',8),metric('nvd@nist.gov','Primary','4.0',7)]});
  assert.deepEqual(cvss,{score:7,source:'nvd@nist.gov',version:'4.0',severity:'HIGH',vector:'test'});
  assert.equal(selectCvss({cvssMetricV40:[metric('bad','Primary','4.0',12)]}),null);
});
test('joins trusted source records by ID, retaining latest and distinguishing missing scores',()=>{
  const id='CVE-2026-1000', onlyKev='CVE-2025-9999';
  const records=normalize([raw(id,'2026-12-04','older'),raw(id,'2026-12-05','updated')],[{cveID:onlyKev,dateAdded:'2026-12-04',requiredAction:'Refer to vendor guidance'}],new Map([[id,{date:'2026-12-05',probability:0,percentile:0}]]));
  assert.equal(records.length,2);
  assert.equal(records[0].kev.action,'Refer to vendor guidance');
  assert.equal(records[0].epss,null);
  assert.equal(records[1].kev,null);
  assert.equal(records[1].description,'updated');
  assert.equal(records[1].epss.probability,0);
});
test('only HTTPS defensive references on approved hosts are surfaced',()=>{
  for(const url of ['javascript:alert(1)','https://nvd.nist.gov.evil.example/path','https://nvd.nist.gov@evil.example','https://github.com/user/exploit','http://msrc.microsoft.com/a'])assert.equal(defensiveUrl(url),null);
  assert.ok(defensiveUrl('https://msrc.microsoft.com/update-guide/'));
  assert.ok(defensiveUrl('https://github.com/advisories/GHSA-xxxx-xxxx-xxxx'));
});
test('published snapshot is unique, bounded and reconciles coverage',()=>{
  const snapshot=JSON.parse(readFileSync(new URL('../content/security-snapshot.json',import.meta.url),'utf8'));
  const {records,coverage}=snapshot;
  assert.equal(new Set(records.map(r=>r.id)).size,records.length);
  assert.equal(records.filter(r=>r.kev).length,coverage.kev);
  assert.equal(records.filter(r=>r.epss).length,coverage.epss);
  assert.ok(coverage.nvd<=2000&&coverage.epss<=270);
  assert.ok(records.some(r=>r.cvss?.version==='3.1'));
});

const match=(vendor,product,vulnerable=true,part='a')=>({criteria:'cpe:2.3:'+part+':'+vendor+':'+product+':*:*:*:*:*:*:*:*',vulnerable});
test('CPE logic keeps nested AND/OR, negation and vulnerable=false platform conditions',()=>{
  const scope=applicability([{operator:'OR',nodes:[{operator:'OR',cpeMatch:[match('php','php')]},{operator:'AND',children:[{operator:'OR',cpeMatch:[match('siemens','firmware')]},{operator:'OR',cpeMatch:[match('siemens','hardware',false,'h')]}]},{operator:'OR',negate:true,cpeMatch:[match('example','excluded')]}]}]);
  assert.deepEqual(scope.products.map(p=>p.product),['php']);
  assert.equal(scope.tree[0].children[1].operator,'AND');
  assert.equal(scope.tree[0].children[1].children[1].matches[0].vulnerable,false);
  assert.equal(scope.tree[0].children[2].negated,true);
  assert.equal(attribution({products:scope.products,applicability:scope.tree}).primary,'php');
  assert.equal(attribution({products:scope.products}).primary,null);
});
test('CVE-2026-109618 uses PHP Group while preserving conflicting NVD and platform evidence',()=>{
  const snapshot=JSON.parse(readFileSync(new URL('../content/security-snapshot.json',import.meta.url),'utf8'));
  const record=snapshot.records.find(r=>r.id==='CVE-2026-109618');
  const result=attribution(record);
  assert.equal(record.kev.vendor,'PHP Group');
  assert.equal(result.primary,'php');
  assert.deepEqual(result.vendors,['php']);
  assert.deepEqual(new Set(result.products.map(p=>p.product)),new Set(['php']));
  assert.ok(record.products.some(p=>p.vendor==='palo_alto_networks'));
  assert.ok(record.applicability.some(n=>n.operator==='AND'&&n.children.some(c=>c.matches.some(p=>p.vendor==='siemens'&&!p.vulnerable))));
});
test('EPSS formatting distinguishes rounded endpoints from exact probabilities',()=>{
  assert.equal(probabilityLabel(.99999),'>99.9%');
  assert.equal(probabilityLabel(.000001),'<0.01%');
  assert.equal(probabilityLabel(1),'100.0%');
  assert.equal(probabilityLabel(0),'0.00%');
});
