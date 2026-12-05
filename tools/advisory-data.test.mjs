import test from 'node:test';
import assert from 'node:assert/strict';
import { advisoryUrl, deduplicate, microsoftRelease, patchStatus, redHatAdvisories, ubuntuAdvisories, updateReferences, updateSource } from './advisory-data.mjs';
import { advisoryViews } from './render-advisories.mjs';
import { filterAdvisories } from '../portal/advisories.js';

const at='2026-12-05T12:00:00Z';
const cve='CVE-2026-10200';

test('Ubuntu preserves release and pocket while ignoring hidden packages and unknown affected versions',()=>{
  const item={id:'USN-42-1', title:'Package issue', published:at, is_hidden:false, cves_ids:[cve,cve,'bad'],release_packages:{noble:[
    {name:'pkg',version:'1:a-2',is_source:false,is_visible:true,pocket:'security'},
    {name:'source',version:'3',is_source:true,is_visible:false}
  ]}};
  const [row]=ubuntuAdvisories({notices:[item]},at);
  assert.deepEqual(row.cves,[cve]);
  assert.equal(row.status,'available');
  assert.equal(row.scopes.length,1);
  assert.equal(row.scopes[0].context,'noble · security');
  assert.equal(row.scopes[0].affected,null);
  assert.equal(row.scopes[0].fixed,'1:a-2');
});

test('Microsoft CVRF keeps product-specific fixed builds and monthly counts distinct',()=>{
  const productTree={FullProductName:[{ProductID:'a',Value:'Windows A'},{ProductID:'b',Value:'Windows B'}]};
  const doc={DocumentTitle:{Value:'November 2026 Security Updates'},DocumentTracking:{InitialReleaseDate:at},
    ProductTree:productTree,Vulnerability:[{CVE:cve,ProductStatuses:[{Type:3,ProductID:['a','b']}],
      Threats:[{Type:3,Description:{Value:'Critical'}}],Remediations:[{Type:2,ProductID:['a'],FixedBuild:'1.2'},{Type:0,ProductID:['b']}]}]};
  const {release,rows:[row]}=microsoftRelease(doc,{ID:'2026-Nov'},at);
  assert.equal(release.monthly,true);
  assert.deepEqual(release.cves,[cve]);
  assert.equal(release.critical,1);
  assert.equal(row.scopes[0].fixed,'1.2');
  assert.equal(row.scopes[1].fixed,null);
  assert.equal(row.scopes[1].mitigation,'documented');
});
test('Microsoft rollup deduplicates CVE, threat and product rows and labels date evidence separately',()=>{
  const first={CVE:cve,ProductStatuses:[{Type:3,ProductID:['a','a']}],Threats:[{Type:3,Description:{Value:'Important'}}]};
  const second={...first,Threats:[{Type:3,Description:{Value:'Critical'}},{Type:3,Description:{Value:'Critical'}}]};
  const {release}=microsoftRelease({DocumentTracking:{InitialReleaseDate:at},DocumentTitle:{Value:'November 2026 Security Updates'},
    ProductTree:{FullProductName:[{ProductID:'a',Value:'Windows A'},{ProductID:'b',Value:'Windows A'}]},
    Vulnerability:[first,second,{CVE:'CVE-2024-10405',ProductStatuses:[{Type:3,ProductID:['b']}],ReleaseDateSpecified:true,ReleaseDate:at},{CVE:'unassigned'}]
  },{ID:'2026-Nov'},at);
  assert.equal(release.cves.length,2);
  assert.deepEqual(release.distribution,{critical:1,important:0,moderate:0,low:0,unknown:1});
  assert.equal(release.datedCves,1);
  assert.equal(release.affectedProductIds,2);
  assert.deepEqual(release.products,['Windows A']);
});
test('official update links merge the same Microsoft KB without dropping other pages',()=>{
  const support='https://support.microsoft.com/help/5131291';
  assert.deepEqual(updateReferences(['https://catalog.update.microsoft.com/v7/site/Search.aspx?q=KB5131291',support,support,'https://ubuntu.com/security/notices/USN-42-1','https://example.org']),[
    {url:support,kb:'KB5131291'},{url:'https://ubuntu.com/security/notices/USN-42-1',kb:null}
  ]);
});
test('Red Hat fixed and affected evidence remains specific to CVE, platform and package',()=>{
  const [row]=redHatAdvisories([{RHSA:'RHSA-2026:42',released_on:at,CVEs:[cve]}],{
    document:{tracking:{id:'RHSA-2026:42'}},vulnerabilities:[{cve,product_status:{fixed:['channel:pkg-2.arch'],known_affected:['other:pkg-1.arch']}}]
  },at);
  assert.equal(row.status,'available');
  assert.equal(row.scopes.length,2);
  assert.equal(row.scopes[0].context,cve+' · channel');
  assert.equal(row.scopes[1].fixed,null);
});
test('unreported patch status, mitigation and explicit no-fix are separate',()=>{
  assert.equal(patchStatus([]),'unknown');
  assert.equal(patchStatus(['mitigation_only']),'mitigation');
  assert.equal(patchStatus(['no_fix']),'no-fix');
  assert.equal(patchStatus(['vendor_fix','no_fix']),'available');
  assert.equal(advisoryUrl('https://ubuntu.com.evil.example/patch'),null);
  assert.equal(advisoryUrl('javascript:alert(1)'),null);
});
test('stable deduplication and an invalid refresh preserve previously fetched source',()=>{
  const prev={records:[{vendor:'ubuntu',id:'USN-42-1',published:'2026-12-03',modified:null}],updated:at};
  const latest={...prev.records[0],modified:'2026-12-05'};
  assert.deepEqual(deduplicate([...prev.records,latest]),[latest]);
  for(const result of [{status:'rejected'},{status:'fulfilled',value:{records:[]}}]){
    const retained=updateSource(prev,result,'2026-12-06T00:00:00Z');
    assert.deepEqual(retained.records,prev.records);
    assert.equal(retained.updated,at);
    assert.equal(retained.lastFailure,'2026-12-06T00:00:00Z');
  }
});
test('rendered advisory links only known internal CVEs and search respects combined filters',()=>{
  const record={id:'USN-42-1',title:'Package update',vendor:'ubuntu',source:'Canonical',cves:[cve,'CVE-2026-99999'],scopes:[],status:'available',published:'2026-12-05',collectedAt:at,url:'https://ubuntu.com/security/notices/USN-42-1'};
  const sources={ubuntu:{records:[record],updated:at}};
  const result=advisoryViews(sources,[{id:cve,kev:{}}],{escape:s=>String(s??''),bi:tr=>tr,visual:()=>'',vendorName:()=> 'Ubuntu',nav:()=>'',page:(r,t,d,html)=>html});
  const html=result.pages.find(([route])=>route.includes('ubuntu-usn'))[1];
  assert.ok(html.includes('/security/cve/'+cve+'/'));
  assert.ok(!html.includes('/security/cve/CVE-2026-99999/'));
  const payload=JSON.parse(result.pages.find(([route])=>route.endsWith('.json'))[1]);
  assert.equal(filterAdvisories(payload,{query:cve.toLowerCase(),vendor:'ubuntu',patch:'available',start:'2026-12-01',kev:true}).length,1);
  assert.equal(filterAdvisories(payload,{query:cve,vendor:'microsoft'}).length,0);
});
