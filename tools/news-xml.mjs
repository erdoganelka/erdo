import { NewsError } from './news-fetch.mjs';

const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
export function feedText(value = '') {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(match,part)=>{
      if(part[0]!=='#') return entities[part.toLowerCase()]??match;
      const hex=part[1].toLowerCase()==='x';
      const point=Number.parseInt(part.slice(hex?2:1),hex?16:10);
      return point>0&&point<=0x10ffff&&!(point>=0xd800&&point<=0xdfff)?String.fromCodePoint(point):'';
    }).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
}

export function parseFeed(payload,{base,format,allowLongExcerpt=true}={}) {
  const clean=payload.replace(/^\uFEFF/,'').replace(/<!--[\s\S]*?-->/g,'').replace(/<\?[\s\S]*?\?>/g,'').trim();
  if (/^<(?:!DOCTYPE\s+html|html\b)/i.test(clean)) throw new NewsError('HTML response instead of XML');
  if (/^<!(?:DOCTYPE|ENTITY)/i.test(clean)) throw new NewsError('XML declarations not allowed');
  const root=/^<(?:[\w.-]+:)?(rss|feed|RDF)(?:\s|>)/i.exec(clean)?.[1]?.toLowerCase();
  if (!root) throw new NewsError('unsupported feed root');
  const atom=root==='feed';
  if(format&&format!==(atom?'atom':'rss')) throw new NewsError('unexpected feed format');
  const tag=atom?'entry':'item';
  const rows=[...clean.matchAll(new RegExp('<(?:[\\w.-]+:)?'+tag+'\\b[^>]*>([\\s\\S]*?)</(?:[\\w.-]+:)?'+tag+'>','gi'))];
  if(rows.length===0&&new RegExp('<(?:[\\w.-]+:)?'+tag+'\\b','i').test(clean)) throw new NewsError('malformed feed entry');
  return rows.slice(0,300).map(([,item])=>{
    const field=(name,prefix='(?:[\\w.-]+:)?')=>feedText(item.match(new RegExp('<'+prefix+name+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+prefix+name+'>','i'))?.[1]);
    const attrs=atom?[...item.matchAll(/<(?:[\w.-]+:)?link\b([^>]+)>/gi)].map(([,x])=>x):[];
    const alternate=attrs.find(x=>/\brel\s*=\s*["']alternate["']/i.test(x))??attrs.find(x=>!/\brel\s*=/i.test(x));
    const link=atom?feedText(alternate?.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1]):field('link');
    const published=atom?field('published'):field('pubDate')||field('date','dc:');
    const updated=atom?field('updated'):'';
    const excerpt=atom?field('summary')||field('content'):field('description');
    // A short excerpt is evidence for the editor, never article copy.
    const evidence=excerpt.length>450 ? (allowLongExcerpt?excerpt.slice(0,450).replace(/\s+\S*$/u,''):null) : excerpt;
    const image = item.match(/<(?:media:(?:content|thumbnail)|enclosure)\b[^>]*\burl=["'](https:\/\/[^"']{1,600}\.(?:jpe?g|png))["']/i)?.[1];
    return {...(image ? {image} : {}),title:field('title'),url:link&&URL.canParse(link,base)?new URL(link,base).href:'',
      date:published||updated,dateKind:published?'published':'updated',evidence:evidence||null};
  });
}
