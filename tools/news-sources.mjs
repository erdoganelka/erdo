const nvd = new URL('https://services.nvd.nist.gov/rest/json/cves/2.0');

export const sources = [
  { id: 'tubitak', name: 'TÜBİTAK', category: 'guides', url: 'https://tubitak.gov.tr/tr/rss.xml', format: 'rss', language: 'tr',
    hosts: ['tubitak.gov.tr'] },
  { id: 'openai', name: 'OpenAI', category: 'ai', url: 'https://openai.com/news/rss.xml', format: 'rss' },
  { id: 'microsoft', name: 'Microsoft Security Blog', category: 'security', url: 'https://www.microsoft.com/en-us/security/blog/feed/', format: 'rss' },
  { id: 'aws', name: 'AWS News Blog', category: 'cloud', url: 'https://aws.amazon.com/blogs/aws/feed/', format: 'rss' },
  { id: 'google', name: 'Google Cloud Blog', category: 'cloud', url: 'https://cloudblog.withgoogle.com/rss/', format: 'rss' },
  { id: 'cloudflare', name: 'Cloudflare Blog', category: 'cloud', url: 'https://blog.cloudflare.com/rss/', format: 'rss' },
  { id: 'azure', name: 'Azure Blog', category: 'cloud', url: 'https://azure.microsoft.com/en-us/blog/feed/', format: 'rss' },
  { id: 'apple', name: 'Apple Newsroom', category: 'cloud', url: 'https://www.apple.com/newsroom/rss-feed.rss', format: 'rss' },
  { id: 'github', name: 'GitHub Changelog', category: 'oss', url: 'https://github.blog/changelog/feed/', format: 'rss' },
  { id: 'msrc', name: 'Microsoft Security Response Center', category: 'security', url: 'https://msrc.microsoft.com/blog/feed/', format: 'rss' },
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
