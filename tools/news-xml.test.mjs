import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFeed } from './news-xml.mjs';
import { requestClient } from './news-fetch.mjs';
import { screenTopics } from './automation/editorial-selection.mjs';

test('Apple-style namespaced Atom recognizes alternate links and labels updated-only dates',()=>{
  const [row]=parseFeed(`<?xml version="1.0"?><a:feed xmlns:a="http://www.w3.org/2005/Atom"><a:entry>
  <a:title><![CDATA[An Apple release]]></a:title><a:link rel="self" href="https://example.invalid"/>
  <a:link rel="alternate" href="/newsroom/entry/?a=1&amp;b=2"/><a:updated>2026-12-07T10:00:00Z</a:updated>
  <a:summary><![CDATA[An <b>official</b> announcement.]]></a:summary></a:entry></a:feed>`,
  {base:'https://www.apple.com/newsroom/rss-feed.rss',format:'atom'});
  assert.equal(row.url,'https://www.apple.com/newsroom/entry/?a=1&b=2');
  assert.equal(row.dateKind,'updated');
  assert.equal(row.evidence,'An official announcement.');
});

test('RSS tolerates stylesheet and CDATA HTML while rejecting HTML roots and XML DTDs',()=>{
  const [row]=parseFeed(`<?xml-stylesheet type="text/xsl"?><rss version="2.0"><channel>
  <item Revision="7"><title>Security revision</title><link>https://msrc.microsoft.com/update-guide/item</link>
  <pubDate>Mon, 07 Dec 2026 09:15:08 GMT</pubDate><description><![CDATA[<!DOCTYPE html><p>Update</p>]]></description></item>
  </channel></rss>`);
  assert.equal(row.evidence,'Update');
  assert.throws(()=>parseFeed('<!DOCTYPE html><html><body>Portal</body></html>'),/HTML response/);
  assert.throws(()=>parseFeed('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///tmp/a">]><rss/>'),/declarations/);
});

test('Selection has exactly one decision per candidate including stale and policy skips',()=>{
  const now=Date.parse('2026-12-08T13:00:00Z');
  const row={id:'1234567890abcdef',sourceId:'apple',sourceName:'Apple Newsroom',status:'source-verified',
    category:'mobile',sourceHeadline:'Official release for an updated smartphone',sourceUrl:'https://www.apple.com/newsroom/example',
    publishedAt:'2026-12-08T12:00:00Z',evidence:'Apple announced a smartphone release for a specified market. Its release provided two distinct retail configuration details and the timing was explicit.'};
  const result=screenTopics([row,{...row,id:'2234567890abcdef',publishedAt:'2026-11-30'},
    {...row,id:'3234567890abcdef',sourceUrl:'https://example.invalid/source'}],[],now);
  assert.equal(result.selected.length,1);
  assert.deepEqual(result.decisions.map(({state,code})=>[state,code]),
    [['selected',null],['rejected','stale'],['rejected','invalid_metadata']]);
});

test('Provider HTTP 400 preserves only the explicitly allowed code',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({error:{code:'json_validate_failed',failed_generation:'private input'}},{status:400}));
  const request=requestClient({requests:1,retries:0,errorCode: body=>body.error.code==='json_validate_failed'?'json_validate_failed':undefined});
  await assert.rejects(request('https://example.invalid'),error=>{
    assert.equal(error.message,'HTTP 400');
    assert.equal(error.providerCode,'json_validate_failed');
    assert.ok(!JSON.stringify(error).includes('private input'));
    return true;
  });
});
