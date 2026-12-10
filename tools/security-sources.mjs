import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { gunzipSync } from 'node:zlib';
import { date, validId } from './security-data.mjs';

const exec = promisify(execFile);
export const nvdUrl = 'https://services.nvd.nist.gov/rest/json/cves/2.0';
export const kevUrl = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
export const epssUrl = 'https://epss.empiricalsecurity.com/epss_scores-current.csv.gz';
export const json = data => JSON.parse(data.toString('utf8'));
export const sixHours = 6 * 3600_000;
export const day = 4 * sixHours;

export function downloader(attempts) {
  let previousNvd = 0;
  return async (name,url,parse,max=20_000_000,retries=1) => {
    for(let attempt=0;attempt<=retries;attempt++) {
      if (name.startsWith('nvd')) {
        await delay(Math.max(0,6500-(Date.now()-previousNvd)));
        previousNvd=Date.now();
      } else if (attempt) await delay(3000);
      attempts[name]=(attempts[name]??0)+1;
      try {
        const {stdout}=await exec('curl',['--fail','--silent','--show-error','--location','--max-redirs','3',
          '--proto','=https','--proto-redir','=https','--max-time','35','--connect-timeout','8',
          '--max-filesize',String(max),url],{encoding:'buffer',maxBuffer:max,timeout:39000});
        return parse(stdout);
      } catch(error) { if(attempt===retries) throw error; }
    }
  };
}

export async function nvdWindow(get, cursor, through) {
  const endpoint = new URL(nvdUrl);
  endpoint.searchParams.set('lastModStartDate',new Date(cursor-5*60000).toISOString());
  endpoint.searchParams.set('lastModEndDate',new Date(through).toISOString());
  endpoint.searchParams.set('resultsPerPage','2000');
  const rows=[];
  let total;
  for(let page=0;page<2;page++){
    endpoint.searchParams.set('startIndex',String(rows.length));
    const data=await get('nvd-delta',endpoint.href,json);
    if(!Number.isInteger(data.totalResults)||data.totalResults<0||data.startIndex!==rows.length||
      !Array.isArray(data.vulnerabilities)||data.vulnerabilities.length>2000||
      (page&&data.totalResults!==total)||data.totalResults<rows.length+data.vulnerabilities.length) throw Error('Invalid NVD page');
    if(data.totalResults>4000) return null;
    total=data.totalResults;
    rows.push(...data.vulnerabilities);
    if(rows.length===total) break;
  }
  if(rows.length!==total||new Set(rows.map(row=>row.cve?.id)).size!==total) throw Error('Incomplete NVD window');
  return rows;
}

// Three contiguous windows maximum. A failed interval never advances its cursor.
export async function catchUpNvd(get, start, target, apply, limit = 3) {
  let cursor = start;
  let raw = 0;
  try {
    for (let window = 0; window < limit && cursor < target; window++) {
      let through = Math.min(target, cursor + 2 * sixHours);
      let rows = await nvdWindow(get, cursor, through);
      if (rows === null) {
        through = Math.min(through, cursor + sixHours / 2);
        rows = await nvdWindow(get, cursor, through);
      }
      if (rows === null) throw Error('NVD window exceeds bounded page budget');
      apply(rows);
      raw += rows.length;
      cursor = through;
    }
    return { cursor, raw, failed: false };
  } catch {
    return { cursor, raw, failed: true };
  }
}

export function kevCatalog(bytes) {
  const data=json(bytes);
  if (!date(data.dateReleased)||!Array.isArray(data.vulnerabilities)||data.count<1000||
    data.count!==data.vulnerabilities.length||new Set(data.vulnerabilities.map(row=>row.cveID)).size!==data.count||
    data.vulnerabilities.some(row=>!validId(row.cveID)||!date(row.dateAdded))) throw Error('Invalid KEV catalog');
  return data;
}

export function epssScores(bytes, ids, expectedDay) {
  if (bytes.length>12_000_000) throw Error('EPSS compressed size limit');
  const text=gunzipSync(bytes,{maxOutputLength:32_000_000}).toString('utf8');
  const first=text.indexOf('\n'), second=text.indexOf('\n',first+1);
  const day=/#model_version:[^,]+,score_date:(\d{4}-\d{2}-\d{2})T[^\r\n]+/.exec(text.slice(0,first))?.[1];
  if(day!==expectedDay||text.slice(first+1,second).trim()!=='cve,epss,percentile') throw Error('Unexpected EPSS date or schema');
  const scores=new Map();
  let rows=0;
  for(const line of text.slice(second+1).trimEnd().split('\n')){
    const values=/^(CVE-\d{4}-\d{4,}),(\d+(?:\.\d+)?(?:e[-+]?\d+)?),(\d+(?:\.\d+)?(?:e[-+]?\d+)?)\r?$/i.exec(line);
    if(!values||++rows>1_000_000) throw Error('Invalid EPSS row or row limit');
    const [,id,epss,percentile]=values;
    if(!validId(id)||!(Number(epss)<=1&&Number(percentile)<=1)) throw Error('Invalid EPSS score');
    if(!ids.has(id)) continue;
    if(scores.has(id)) throw Error('Duplicate matched EPSS ID');
    scores.set(id,{date:day,probability:Number(epss),percentile:Number(percentile)});
  }
  if(rows<100_000||!scores.size) throw Error('Incomplete EPSS file');
  return {day,scores,rows};
}
