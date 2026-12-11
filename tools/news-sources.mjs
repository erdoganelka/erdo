const nvd = new URL('https://services.nvd.nist.gov/rest/json/cves/2.0');

export const primaryEditorialIds = new Set(['nasa','playstation','amd','samsung-tr','google-tr']);

export const sources = [
  { id: 'gamer-tr', releaseDiscoveryOnly:true, name: 'Gamer.com.tr', category: 'gaming', url: 'https://www.gamer.com.tr/feed', format: 'rss', language: 'tr', discoveryOnly: true, hosts: ['www.gamer.com.tr'] },
  { id: 'basin-tech', releaseDiscoveryOnly:true, name: 'Basın Bültenleri Teknoloji', category: 'software', url: 'https://basinbultenleri.com/feed?kategori=teknoloji', format: 'rss', language: 'tr', discoveryOnly: true, publisherGroup: 'basinbultenleri', hosts: ['basinbultenleri.com'] },
  { id: 'basin-auto', releaseDiscoveryOnly:true, name: 'Basın Bültenleri Otomotiv', category: 'ev', url: 'https://basinbultenleri.com/feed?kategori=otomotiv', format: 'rss', language: 'tr', discoveryOnly: true, publisherGroup: 'basinbultenleri', hosts: ['basinbultenleri.com'], titleFilter: /elektrikli|batarya|şarj|otonom|hibrit|yazılım|mobilite/i },
  { id: 'nasa', releaseDiscoveryOnly:true, name: 'NASA', category: 'science', url: 'https://www.nasa.gov/feed/', format: 'rss', hosts: ['www.nasa.gov'], pathPrefix:'/news-release/' },
  { id: 'playstation', releaseDiscoveryOnly:true, name: 'PlayStation Blog', category: 'gaming', url: 'https://blog.playstation.com/feed/', format: 'rss', hosts: ['blog.playstation.com'] },
  { id: 'google-tr', releaseDiscoveryOnly:true, name: 'Google Türkiye Blog', category: 'software', url: 'https://blog.google/intl/tr-tr/rss/', format: 'rss', language: 'tr', hosts: ['blog.google'], publisherGroup: 'google' },
  { id: 'samsung-tr', releaseDiscoveryOnly:true, name: 'Samsung Türkiye Newsroom', category: 'mobile', url: 'https://news.samsung.com/tr/feed', format: 'rss', hosts: ['news.samsung.com'], language:'tr', publisherGroup:'samsung' },
  { id: 'amd', releaseDiscoveryOnly:true, name: 'AMD Newsroom', category: 'hardware', url: 'https://ir.amd.com/news-events/press-releases/rss', format: 'rss', hosts: ['ir.amd.com'] },
  { id: 'tubitak', name: 'TÜBİTAK', category: 'guides', url: 'https://tubitak.gov.tr/tr/rss.xml', format: 'rss', language: 'tr',
    hosts: ['tubitak.gov.tr'] },
  { id: 'tubitak-bilim-genc', releaseDiscoveryOnly:true, name: 'TÜBİTAK Bilim Genç', category: 'science', url: 'https://bilimgenc.tubitak.gov.tr/rss.xml',
    format: 'rss', language:'tr', discoveryOnly:true, publisherGroup:'tubitak', hosts:['bilimgenc.tubitak.gov.tr'], upgradeFeedLinks:true },
  { id: 'openai', name: 'OpenAI', category: 'ai', url: 'https://openai.com/news/rss.xml', format: 'rss' },
  { id: 'microsoft', name: 'Microsoft Security Blog', category: 'security', url: 'https://www.microsoft.com/en-us/security/blog/feed/', format: 'rss' },
  { id: 'aws', name: 'AWS News Blog', category: 'cloud', url: 'https://aws.amazon.com/blogs/aws/feed/', format: 'rss' },
  { id: 'google', name: 'Google Cloud Blog', category: 'cloud', url: 'https://cloudblog.withgoogle.com/rss/', format: 'rss' },
  { id: 'cloudflare', name: 'Cloudflare Blog', category: 'cloud', url: 'https://blog.cloudflare.com/rss/', format: 'rss' },
  { id: 'azure', name: 'Azure Blog', category: 'cloud', url: 'https://azure.microsoft.com/en-us/blog/feed/', format: 'rss' },
  { id: 'apple', name: 'Apple Newsroom', category: 'cloud', url: 'https://www.apple.com/newsroom/rss-feed.rss', format: 'atom', hosts:['www.apple.com'] },
  { id: 'github', name: 'GitHub Changelog', category: 'oss', url: 'https://github.blog/changelog/feed/', format: 'rss' },
  { id: 'msrc', name: 'Microsoft Security Response Center', category: 'security', url: 'https://api.msrc.microsoft.com/update-guide/rss', format: 'rss', hosts:['msrc.microsoft.com'], revisionFeed:true },
  { id: 'ghsa', name: 'GitHub Security Advisories', category: 'security', url: 'https://api.github.com/advisories?type=reviewed&per_page=6', format: 'ghsa' },
  { id: 'aws-architecture', name: 'AWS Architecture Blog', category: 'guides', url: 'https://aws.amazon.com/blogs/architecture/feed/', format: 'rss' },
  { id: 'node', name: 'Node.js Releases', category: 'oss', url: 'https://api.github.com/repos/nodejs/node/releases?per_page=6', format: 'github' },
  { id: 'cisa', name: 'CISA KEV', category: 'security', url: 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json', format: 'cisa' },
  { id: 'nvd', name: 'NIST NVD', category: 'security', format: 'nvd', url(now) {
    const url = new URL(nvd);
    url.searchParams.set('pubStartDate', new Date(now.getTime() - 7 * 864e5).toISOString());
    url.searchParams.set('pubEndDate', now.toISOString());
    url.searchParams.set('resultsPerPage', '6');
    return url.href;
  } }
];
