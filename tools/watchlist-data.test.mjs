import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWatchCatalog,emptyWatchlist,filterWatchRecords,productKey,summarizeWatchlist,validateWatchlist} from '../portal/watchlist-data.mjs';

const id='CVE-2026-12345';
const other='CVE-2026-12346';
const fixture={
  vendors:{vendor:'Vendor',other:'Other'},
  records:[
    [id,'2026-12-01','',9,'CRITICAL',.2,['vendor','other'],['Server','Client'],{added:'2026-12-02'},null,[[0,0],[1,1]]],
    [other,'2026-12-03','',7,'HIGH',null,['vendor'],['Server Pro'],null,'vendor']
  ]
};
const advisory={vendor:'vendor',vendorName:'Vendor',id:'AD-1',title:'Update',href:'/security/advisories/vendor-ad-1/',officialUrl:'https://ubuntu.com/security/notices/',
  products:['Server','Server Pro','Platform condition'],cves:[id,other],watch:[[0,0],[1,0]],status:'available',published:'2026-12-04'};
const item=(product,vendor='vendor',version='')=>({vendor,product,version});

test('exact pairs exclude a different vendor, a lookalike product and unsupported platform rows',()=>{
  const catalog=buildWatchCatalog(fixture,[advisory]);
  assert.deepEqual([...catalog.catalog.get(productKey('vendor','Server')).cves],[id]);
  assert.deepEqual([...catalog.catalog.get(productKey('other','Client')).cves],[id]);
  assert.equal(catalog.catalog.has(productKey('vendor','Client')),false);
  assert.equal(catalog.catalog.has(productKey('vendor','Platform condition')),false);
  assert.equal(summarizeWatchlist(catalog,{products:[item('Serve')]}).counts.cves,0);
});
test('CVE and advisory totals are deduplicated across tracked products',()=>{
  const catalog=buildWatchCatalog(fixture,[advisory]);
  const summary=summarizeWatchlist(catalog,{products:[item('Server'),item('Client','other'),item('Server Pro')]});
  assert.deepEqual(summary.counts,{products:3,cves:2,critical:1,high:1,kev:1,unknownSeverity:0,elevated:1,missingEpss:1,available:1,unknown:0});
  assert.equal(summary.priority[0].id,id);
  assert.equal(summary.recent[0].id,'AD-1');
});
test('multi-CVE advisory without a scoped association does not assign all CVEs to a product',()=>{
  const unresolved={...advisory,watch:[[0]],status:'unknown'};
  const catalog=buildWatchCatalog(fixture,[unresolved]);
  assert.deepEqual([...catalog.catalog.get(productKey('vendor','Server')).cves],[id]);
  const summary=summarizeWatchlist(catalog,{products:[item('Server')]});
  assert.equal(summary.counts.unknown,1);
  assert.equal(summary.counts.cves,1);
});
test('version notes are stored and never used to infer affected status',()=>{
  const catalog=buildWatchCatalog(fixture,[]);
  const state={...emptyWatchlist(),products:[item('Server','vendor','10.0.2')]};
  const summary=summarizeWatchlist(catalog,state);
  assert.equal(summary.products[0].version,'10.0.2');
  assert.equal(summary.products[0].matched,true);
  assert.equal(summary.products[0].cves,1);
  assert.equal(Object.hasOwn(summary.products[0],'affected'),false);
});
test('JSON round-trip preserves version notes and personal patch markings',()=>{
  const state={...emptyWatchlist(),products:[item('Server','vendor','10.0.2')],statuses:{['cve:'+id]:'reviewing','advisory:vendor:AD-1':'updated'}};
  assert.deepEqual(validateWatchlist(JSON.parse(JSON.stringify(state))),state);
});
test('invalid JSON schema, duplicate products, uncontrolled statuses and lengths are rejected',()=>{
  for(const value of [null,[],{schemaVersion:2,products:[],statuses:{}},
    {...emptyWatchlist(),products:[item('Server'),item('SERVER')]},
    {...emptyWatchlist(),products:[item('Server','<script>')]},
    {...emptyWatchlist(),products:[item('Server','vendor','a'.repeat(81))]},
    {...emptyWatchlist(),statuses:{['cve:'+id]:'installed-automatically'}}])assert.equal(validateWatchlist(value),null);
});
test('empty watchlist produces no records and retains no personal data',()=>{
  const summary=summarizeWatchlist(buildWatchCatalog(fixture,[advisory]),emptyWatchlist());
  assert.ok(Object.values(summary.counts).every(value=>value===0));
});

test('missing CVSS severity and EPSS are distinct from NONE and a zero score',()=>{
  const records=[[id,null,'',0,'NONE',0,['vendor'],['Server'],null,'vendor'],[other,null,'',null,null,null,['vendor'],['Server'],null,'vendor']];
  const {counts}=summarizeWatchlist(buildWatchCatalog({records},[]),{products:[item('Server')]});
  assert.equal(counts.cves,2);
  assert.equal(counts.unknownSeverity,1);
  assert.equal(counts.missingEpss,1);
  assert.equal(counts.elevated,0);
});

test('record search combines advisory and CVE identifiers with local status filtering',()=>{
  const rows=[{id:'AD-1',key:'advisory:vendor:AD-1',title:'Security update',cves:[id]}, {id:other,key:'cve:'+other,title:other}];
  const statuses={'advisory:vendor:AD-1':'planned'};
  assert.deepEqual(filterWatchRecords(rows,statuses,id.toLowerCase(),'planned'),[rows[0]]);
  assert.deepEqual(filterWatchRecords(rows,statuses,'','unmarked'),[rows[1]]);
  assert.deepEqual(filterWatchRecords(rows,statuses,other,'planned'),[]);
});
