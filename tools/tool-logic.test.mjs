import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeIp, backup, bandwidth, base64, isUuid4, json, passwords, raid, sha,
  strength, subnet, unbiased, units, urlConvert, uuids } from '../portal/tool-logic.mjs';

test('IPv4 boundaries and masks, including /0, /31 and /32',()=>{
  assert.deepEqual(subnet('192.168.1.130',26),{mask:'255.255.255.192',wildcard:'0.0.0.63',
    network:'192.168.1.128',broadcast:'192.168.1.191',first:'192.168.1.129',last:'192.168.1.190',total:64,hosts:62});
  assert.equal(subnet('255.255.255.255',0).total,4294967296);
  assert.equal(subnet('192.0.2.1',31).hosts,2);
  assert.equal(subnet('192.0.2.1',31).broadcast,null);
  assert.equal(subnet('192.0.2.1',32).first,'192.0.2.1');
  assert.equal(subnet('192.0.2.1',32).hosts,1);
  for(const ip of ['1.2.3.256','001.2.3.4','1.2.3','1..3.4'])assert.throws(()=>analyzeIp(ip),/ip/);
  assert.throws(()=>subnet('192.0.2.1',33));
});

test('IPv6 canonical form, mapped IPv4 and registry categories',()=>{
  const ipv6=analyzeIp('2001:0db8:0:0:0:0:0:7');
  assert.equal(ipv6.address,'2001:db8::7');
  assert.equal(ipv6.expanded,'2001:0db8:0000:0000:0000:0000:0000:0007');
  assert.equal(ipv6.type,'documentation');
  assert.equal(analyzeIp('2001:0:0:1:0:0:1:1').address,'2001::1:0:0:1:1');
  assert.equal(analyzeIp('::ffff:192.168.1.1').embeddedType,'private');
  assert.equal(analyzeIp('::ffff:c0a8:101').mapped,'192.168.1.1');
  assert.equal(analyzeIp('::1').type,'loopback');
  assert.equal(analyzeIp('fe80::1').type,'linkLocal');
  assert.equal(analyzeIp('ff02::1').type,'multicast');
  assert.equal(analyzeIp('192.0.0.9').type,'specialGlobal');
  assert.equal(analyzeIp('100.64.9.2').type,'shared');
  for(const ip of ['1::2::3',':::1','2001:db8:1','1:2:3:4:5:6:7:8:9','::ffff:999.0.0.1','fe80::1%3'])assert.throws(()=>analyzeIp(ip),/ip/);
});

test('Unbiased password sampling and strength flags',()=>{
  const queue=[4294967295,5];
  assert.equal(unbiased(3,{getRandomValues(out){out[0]=queue.shift();}}),2);
  let offset=0;
  const sequence=[0,24,49,57];
  const generated=passwords(4,2,['upper','lower','digits','symbols'],true,{getRandomValues(out){out[0]=sequence[offset++%sequence.length];}});
  for(const s of generated){
    assert.equal(s.length,4);assert.match(s,/[A-Z]/);assert.match(s,/[a-z]/);assert.match(s,/\d/);assert.match(s,/\W/);
    assert.doesNotMatch(s,/[0O1Il|]/);
  }
  assert.throws(()=>passwords(8,1,[],false),/groups/);
  assert.throws(()=>passwords(7,26,['upper'],false));
  assert.equal(strength('qwerty12345').common,true);
  assert.equal(strength('zzzABCDEF').repeated,true);
});

test('SHA-256, SHA-384 and SHA-512 known vectors',async()=>{
  const result=Object.fromEntries(await sha('abc',['SHA-256','SHA-384','SHA-512']));
  assert.equal(result['SHA-256'],'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(result['SHA-384'],'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7');
  assert.equal(result['SHA-512'],'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f');
  assert.equal((await sha(Uint8Array.of(97,98,99).buffer,['SHA-256']))[0][1],result['SHA-256']);
});

test('JSON validation, injection-like strings and exact number preservation',()=>{
  const raw='{"x":90071992547409999,"x":"<img src=x onerror=alert(1)>","nested":[1,{"y":true}]}';
  const formatted=json(raw,'format',2);
  assert.match(formatted,/\n  "x": 90071992547409999/);
  assert.equal(json(formatted,'minify',2),raw);
  assert.equal(json(' {"valid":[]} ','validate',2),'');
  assert.throws(()=>json('{"x":}','validate',2),/json:/);
  assert.throws(()=>json('{ "x": 1, }','minify',2),/json:/);
});

test('Base64 Unicode and strict padding',()=>{
  const data='İstanbul 🚀 中文';
  for(const safe of [false,true])assert.equal(base64(base64(data,'encode',safe),'decode',safe),data);
  assert.equal(base64('Merhaba','encode'),'TWVyaGFiYQ==');
  assert.equal(base64('77u/YQ==','decode'),'\ufeffa');
  for(const bad of ['&bad','Zh==','aa=a','AAA==','A','/w=='])assert.throws(()=>base64(bad,'decode'),/base64/);
});

test('UUID v4 variant and URL component rules',()=>{
  const [value]=uuids(1);assert.ok(isUuid4(value));
  assert.equal(isUuid4('00000000-0000-4000-7000-000000000000'),false);
  assert.equal(isUuid4('00000000-0000-5000-8000-000000000000'),false);
  assert.throws(()=>uuids(101));
  const text='a&İ? 日本';
  assert.equal(urlConvert(urlConvert(text,'encode'),'decode'),text);
  assert.equal(urlConvert('https://example.test/a b?q=x','encode',true),'https://example.test/a%20b?q=x');
  assert.equal(urlConvert('a+b','decode'),'a+b');
  assert.throws(()=>urlConvert('%E0%A4%A','decode'),/url/);
});

test('RAID capacities and limits',()=>{
  for(const [level,count,usable] of [['0',4,16],['1',4,4],['5',4,12],['6',4,8],['10',4,8]]){
    const x=raid(level,count,4,'TB');
    assert.equal(x.usable,usable*1e12);
    assert.equal(x.overhead,16e12-x.usable);
  }
  assert.equal(raid('1',4,1,'TiB').tolerance,3);
  assert.throws(()=>raid('10',5,1,'TiB'));
  assert.throws(()=>raid('6',3,1,'TB'));
  assert.equal(units.TiB,1099511627776);
});

test('Backup assumptions and effective transfer speed',()=>{
  const week=backup(1,'TB',5,7,7,0,0,0,0);
  assert.equal(week.fulls,1);assert.equal(week.incrementals,6);assert.equal(week.total,1.3e12);
  const month=backup(1,'TB',5,30,7,20,0,10,20);
  assert.equal(month.fulls,5);assert.equal(month.incrementals,25);assert.ok(Math.abs(month.total-6.6e12)<1);
  assert.equal(backup(1,'TB',0,1,1,50,50,0,0).total,0.25e12);
  assert.throws(()=>backup(1,'TB',101,7,7,0,0,0,0));
  assert.equal(bandwidth(1,'GB',100,'Mbps',100,1,'min').seconds,80);
  assert.equal(bandwidth(1,'GiB',1,'Gbps',100,1,'s').required,8589934592);
  assert.equal(bandwidth(1,'GB',100,'Mbps',50,160,'s').seconds,160);
  assert.equal(bandwidth(1,'GB',100,'Mbps',50,160,'s').required,1e8);
});
