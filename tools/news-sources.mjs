const nvd = new URL('https://services.nvd.nist.gov/rest/json/cves/2.0');

export const sources = [
  { id: 'gamer-tr', name: 'Gamer.com.tr', category: 'gaming', url: 'https://www.gamer.com.tr/feed', format: 'rss', language: 'tr', discoveryOnly: true, hosts: ['www.gamer.com.tr'] },
  { id: 'basin-tech', name: 'Basın Bültenleri Teknoloji', category: 'software', url: 'https://basinbultenleri.com/feed?kategori=teknoloji', format: 'rss', language: 'tr', discoveryOnly: true, publisherGroup: 'basinbultenleri', hosts: ['basinbultenleri.com'] },
  { id: 'basin-auto', name: 'Basın Bültenleri Otomotiv', category: 'ev', url: 'https://basinbultenleri.com/feed?kategori=otomotiv', format: 'rss', language: 'tr', discoveryOnly: true, publisherGroup: 'basinbultenleri', hosts: ['basinbultenleri.com'], titleFilter: /elektrikli|batarya|şarj|otonom|hibrit|yazılım|mobilite/i },
  { id: 'ars', name: 'Ars Technica', category: 'software', url: 'https://arstechnica.com/feed/', format: 'rss', discoveryOnly: true, hosts: ['arstechnica.com'] },
  { id: 'bleeping', name: 'BleepingComputer', category: 'security', url: 'https://www.bleepingcomputer.com/feed/', format: 'rss', discoveryOnly: true, hosts: ['www.bleepingcomputer.com'] },
  { id: 'macrumors', name: 'MacRumors', category: 'mobile', url: 'https://feeds.macrumors.com/MacRumors-All', format: 'rss', discoveryOnly: true, hosts: ['www.macrumors.com'] },
  { id: '9to5mac', name: '9to5Mac', category: 'mobile', url: 'https://9to5mac.com/feed/', format: 'rss', discoveryOnly: true, hosts: ['9to5mac.com'], publisherGroup: '925' },
  { id: 'electrek', name: 'Electrek', category: 'ev', url: 'https://electrek.co/feed/', format: 'rss', discoveryOnly: true, hosts: ['electrek.co'], publisherGroup: '925' },
  { id: 'nasa', name: 'NASA', category: 'science', url: 'https://www.nasa.gov/feed/', format: 'rss', hosts: ['www.nasa.gov'], pathPrefix:'/news-release/' },
  { id: 'playstation', name: 'PlayStation Blog', category: 'gaming', url: 'https://blog.playstation.com/feed/', format: 'rss', hosts: ['blog.playstation.com'] },
  { id: 'warframe-steam', name: 'Digital Extremes on Steam', category: 'gaming',
    url: 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v0002/?appid=230410&count=3&maxlength=450&feeds=steam_community_announcements',
    format: 'steam-announcement', appId:230410, topicAnchors:['warframe tau'],
    hosts:['steamstore-a.akamaihd.net','store.steampowered.com','steamcommunity.com'] },
  { id: 'xbox', name: 'Xbox Wire', category: 'gaming', url: 'https://news.xbox.com/en-us/feed/', format: 'rss', hosts: ['news.xbox.com'], publisherGroup: 'microsoft' },
  { id: 'android', name: 'Google Android', category: 'mobile', url: 'https://blog.google/products/android/rss/', format: 'rss', hosts: ['blog.google'], publisherGroup: 'google' },
  { id: 'google-tr', name: 'Google Türkiye Blog', category: 'software', url: 'https://blog.google/intl/tr-tr/rss/', format: 'rss', language: 'tr', hosts: ['blog.google'], publisherGroup: 'google' },
  { id: 'nvidia', name: 'NVIDIA Blog', category: 'hardware', url: 'https://blogs.nvidia.com/feed/', format: 'rss', hosts: ['blogs.nvidia.com'] },
  { id: 'samsung', name: 'Samsung Global Newsroom', category: 'mobile', url: 'https://news.samsung.com/global/feed', format: 'rss', hosts: ['news.samsung.com'], publisherGroup:'samsung' },
  { id: 'samsung-tr', name: 'Samsung Türkiye Newsroom', category: 'mobile', url: 'https://news.samsung.com/tr/feed', format: 'rss', hosts: ['news.samsung.com'], language:'tr', publisherGroup:'samsung' },
  { id: 'amd', name: 'AMD Newsroom', category: 'hardware', url: 'https://ir.amd.com/news-events/press-releases/rss', format: 'rss', hosts: ['ir.amd.com'] },
  { id: 'tubitak', name: 'TÜBİTAK', category: 'guides', url: 'https://tubitak.gov.tr/tr/rss.xml', format: 'rss', language: 'tr',
    hosts: ['tubitak.gov.tr'] },
  { id: 'tubitak-bilim-genc', name: 'TÜBİTAK Bilim Genç', category: 'science', url: 'https://bilimgenc.tubitak.gov.tr/rss.xml',
    format: 'rss', language:'tr', discoveryOnly:true, publisherGroup:'tubitak', hosts:['bilimgenc.tubitak.gov.tr'], upgradeFeedLinks:true },
  { id: 'openai', name: 'OpenAI', category: 'ai', url: 'https://openai.com/news/rss.xml', format: 'rss' },
  { id: 'microsoft', name: 'Microsoft Security Blog', category: 'security', url: 'https://www.microsoft.com/en-us/security/blog/feed/', format: 'rss' },
  { id: 'aws', name: 'AWS News Blog', category: 'cloud', url: 'https://aws.amazon.com/blogs/aws/feed/', format: 'rss' },
  { id: 'google', name: 'Google Cloud Blog', category: 'cloud', url: 'https://cloudblog.withgoogle.com/rss/', format: 'rss' },
  { id: 'cloudflare', name: 'Cloudflare Blog', category: 'cloud', url: 'https://blog.cloudflare.com/rss/', format: 'rss' },
  { id: 'azure', name: 'Azure Blog', category: 'cloud', url: 'https://azure.microsoft.com/en-us/blog/feed/', format: 'rss' },
  { id: 'apple', name: 'Apple Newsroom', category: 'mobile', url: 'https://www.apple.com/newsroom/rss-feed.rss', format: 'atom', hosts:['www.apple.com'] },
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
