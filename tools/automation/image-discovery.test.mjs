import assert from 'node:assert/strict';
import test from 'node:test';
import { contextMatch, pageSignals, visualScore, visualTopic } from './image-discovery.mjs';

test('model matching allows compact notation and rejects other generations and variants', () => {
  const topic=visualTopic({sourceHeadline:'Introducing RTX 5070 for desktop PCs'});
  assert.ok(visualScore(topic,'NVIDIA GeForce RTX5070 Founders Edition'));
  assert.equal(visualScore(topic,'NVIDIA GeForce RTX 4090 Founders Edition'),0);
  assert.equal(visualScore(topic,'NVIDIA GeForce RTX 5070 Ti'),0);
  const phone=visualTopic({sourceHeadline:'Galaxy S27 Ultra launches for mobile creators'});
  assert.ok(visualScore(phone,'Samsung Galaxy S27 Ultra in black'));
  assert.equal(visualScore(phone,'Samsung Galaxy S26 Ultra in black'),0);
  assert.equal(visualScore(phone,'Samsung Galaxy S27 Plus in black'),0);
});

test('supporting keywords alone cannot stand in for the named product', () => {
  const topic=visualTopic({sourceHeadline:'What’s new with Cortex Framework: Build Gemini agents faster with ERP, CRM and edge data'});
  assert.equal(visualScore(topic,'TreesoftOffice.org - Elektro-CAD · CRM · ERP'),0);
  assert.ok(visualScore(topic,'Cortex Framework architecture at a developer session'));
});

test('unseen subjects can match a named mission and rejects an unrelated mission', () => {
  const topic=visualTopic({sourceHeadline:'NASA Invites Media to Artemis III Short Stack Tanking Test'});
  assert.ok(visualScore(topic,'Artemis III short stack configuration at the Vehicle Assembly Building'));
  assert.equal(visualScore(topic,'Artemis II rocket in the Vehicle Assembly Building'),0);
});

test('a partial game title cannot pass as the named sequel',()=>{
  const topic=visualTopic({sourceHeadline:'The music of Until Dawn 2: composer revealed'});
  assert.equal(visualScore(topic,'The Dark Dawn 2'),0);
  assert.ok(visualScore(topic,'Until Dawn 2'));
});
test('unseen venues and metadata leads are separate from model matches',()=>{
  const x=pageSignals('<meta property="og:image" content="/press.jpg"><article><p>Showcase at Avalon Arena</p><img src="/a.jpg"></article>', 'https://example.org/',{feedImage:'https://example.org/rss.jpg'});
  assert.equal(x.leads.size,3);
  assert.equal(contextMatch(x.context,{provider:'commons',caption:'Avalon Arena exterior'}),false);
  assert.equal(contextMatch('car racing simulator',{provider:'commons',caption:'Motor racing simulator'}),false);
});

import { editorialImageOptions } from '../editorial-images.mjs';
test('publisher office cannot be substituted by city, venue, or other office',()=>{
  const {context}=pageSignals('', 'https://example.com/',{sourceName:'Veloria Blog',sourceHeadline:'Veloria introduces Nova'});
  assert.ok(contextMatch(context,{provider:'commons',caption:'Veloria headquarters'}));
  for(const caption of ['Veloria skyline','Other office','Veloria Hotel','Veloria office panorama'])
    assert.equal(contextMatch(context,{provider:'commons',caption}),false);
  assert.equal(visualScore(visualTopic({sourceHeadline:'Investment in San Francisco'}),'San Francisco'),0);
  assert.equal(visualScore(visualTopic({sourceHeadline:'Sydney Opera House'}),'Sydney Opera House at night'),0);
  assert.equal(editorialImageOptions({title:{en:'Gran Turismo 7 update'}})[0].id,'gt');
  assert.equal(editorialImageOptions({sourceName:'OpenAI',title:{en:'Australian privacy notice'}})[0].id,'au');
  assert.equal(editorialImageOptions({title:{en:'Samsung announces Galaxy S28'}})[0].id,'samsung');
});
