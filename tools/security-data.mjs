const idPattern = /^CVE-\d{4}-\d{4,}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}/;
export const validId = value => typeof value === 'string' && idPattern.test(value);
export const date = value => typeof value === 'string' && datePattern.test(value) && Number.isFinite(Date.parse(value)) ? value.slice(0, 10) : null;
const text = (value, limit = 2048) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const alias = { paloaltonetworks: 'palo_alto_networks', apache_software_foundation: 'apache', canonical: 'ubuntu', the_linux_foundation: 'linux', php_group: 'php', redhat: 'red_hat', red_hat_inc: 'red_hat' };
export function vendorKey(value) {
  const key = text(value, 120).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return alias[key] ?? key;
}

export function selectCvss(metrics = {}) {
  for (const version of ['40', '31', '30', '2']) {
    const candidates = (metrics['cvssMetricV' + version] ?? []).filter(({cvssData: data}) => Number.isFinite(data?.baseScore) && data.baseScore >= 0 && data.baseScore <= 10);
    candidates.sort((a,b) => Number(b.type === 'Primary') - Number(a.type === 'Primary') || Number(b.source === 'nvd@nist.gov') - Number(a.source === 'nvd@nist.gov') || String(a.source).localeCompare(String(b.source)));
    const metric = candidates[0];
    if (metric) {
      const data = metric.cvssData;
      const severity = String(data.baseSeverity ?? metric.baseSeverity ?? '').toUpperCase();
      return { score: data.baseScore, version: text(data.version, 8), vector: text(data.vectorString, 300), source: text(metric.source, 160), severity: ['CRITICAL','HIGH','MEDIUM','LOW','NONE'].includes(severity) ? severity : null };
    }
  }
  return null;
}

function applicabilityNode(node) {
  const matches = (node.cpeMatch ?? []).flatMap(match => {
    const [prefix,format,part,vendor,product,version] = (match.criteria ?? '').split(/(?<!\\):/);
    if (prefix !== 'cpe' || format !== '2.3' || !vendor || !product || typeof match.vulnerable !== 'boolean') return [];
    const range = Object.fromEntries(['versionStartIncluding','versionStartExcluding','versionEndIncluding','versionEndExcluding'].filter(k=>match[k]).map(k=>[k,text(match[k],120)]));
    return [{vendor:vendorKey(vendor),product:text(product,120),version:version&&!['*','-'].includes(version)?text(version,120):null,range,part,criteria:match.criteria,vulnerable:match.vulnerable}];
  });
  const children = [...(node.nodes ?? []),...(node.children ?? [])].map(applicabilityNode);
  const operator = ['AND','OR'].includes(node.operator) ? node.operator : children.length+matches.length===1?'OR':null;
  return {operator,negated:node.negate===true,matches,children};
}

export function applicability(configurations = []) {
  const tree = configurations.map(applicabilityNode);
  const direct = new Map();
  function visit(node, constrained) {
    const conditional = constrained || node.negated || node.operator !== 'OR';
    if (!conditional) for (const match of node.matches) if (match.vulnerable) direct.set(match.criteria+JSON.stringify(match.range),match);
    node.children.forEach(child=>visit(child,conditional));
  }
  tree.forEach(node=>visit(node,false));
  return {tree,products:[...direct.values()]};
}

export function attribution(record) {
  const known=vendorKey(record.kev?.vendor);
  const directProducts=record.applicability ? record.products.filter(item=>!known||item.vendor===known) : [];
  const advisory = !known && !directProducts.length && !record.nvdRejected ? record.advisoryAttribution : null;
  const products=advisory ? advisory.products.map(product=>({product,vendor:advisory.vendor})) : directProducts;
  const direct=[...new Set(products.map(item=>item.vendor).filter(Boolean))];
  const primary=known || (direct.length===1?direct[0]:null);
  return {primary, products, vendors:[...new Set([primary,...direct].filter(Boolean))], ...(advisory ? {source:'vendor-advisory'} : {})};
}

const defensiveHosts = ['nvd.nist.gov','www.cisa.gov','cisa.gov','cve.org','www.cve.org','msrc.microsoft.com','sec.cloudapps.cisco.com','tools.cisco.com','www.fortiguard.com','fortiguard.fortinet.com','support.broadcom.com','www.broadcom.com','www.vmware.com','www.veeam.com','www.commvault.com','documentation.commvault.com','security.paloaltonetworks.com','ubuntu.com','access.redhat.com','support.apple.com','chromereleases.googleblog.com','source.android.com','developers.cloudflare.com','osv.dev'];
export function defensiveUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || value.length > 700) return null;
    if (defensiveHosts.includes(url.hostname) || (url.hostname === 'github.com' && /^\/(?:advisories\/GHSA-|[^/]+\/[^/]+\/security\/advisories\/GHSA-)/i.test(url.pathname))) return url.href;
  } catch {}
  return null;
}

export function normalize(nvd, kev, epss) {
  const records = new Map();
  const listed = new Map(kev.map(item => [item.cveID,item]));
  const nvdRecords = new Map();
  for (const {cve} of nvd) if (validId(cve?.id) && cve.vulnStatus !== 'Rejected') {
    const previous = nvdRecords.get(cve.id);
    if (!previous || String(previous.lastModified) < String(cve.lastModified)) nvdRecords.set(cve.id,cve);
  }
  for (const id of new Set([...nvdRecords.keys(), ...listed.keys()])) {
    if (!validId(id)) continue;
    const cve = nvdRecords.get(id);
    const item = listed.get(id);
    const scope = applicability(cve?.configurations);
    const refs = (cve?.references ?? []).filter(ref => !(ref.tags ?? []).includes('Exploit')).map(ref => defensiveUrl(ref.url));
    // KEV notes sometimes include vendor advisory URLs alongside prose.
    for (const url of String(item?.notes ?? '').match(/https:\/\/[^\s;,]+/g) ?? []) refs.push(defensiveUrl(url.replace(/[.)]+$/, '')));
    records.set(id, {
      id, published: date(cve?.published), modified: date(cve?.lastModified),
      description: text(cve?.descriptions?.find(d=>d.lang==='en')?.value ?? item?.shortDescription),
      descriptionSource: cve?.descriptions?.some(d=>d.lang==='en') ? 'NIST NVD' : item ? 'CISA KEV' : null,
      cvss: selectCvss(cve?.metrics), products: scope.products, applicability: cve ? scope.tree : null,
      kev: item ? { added: date(item.dateAdded), due: date(item.dueDate), vendor: text(item.vendorProject,120),
        product: text(item.product,180), action: text(item.requiredAction), ransomware: ['Known','Unknown'].includes(item.knownRansomwareCampaignUse) ? item.knownRansomwareCampaignUse : null } : null,
      epss: epss.get(id) ?? null, references: [...new Set(refs.filter(Boolean))].slice(0,12)
    });
  }
  return [...records.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
