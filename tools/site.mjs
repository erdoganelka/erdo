import { createServer } from 'node:http';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative, resolve, sep, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { brandLegacyPage, renderPages, renderReviewPages } from './render-portal.mjs';
import { toolIllustrations } from './render-tools.mjs';
import { approvedMedia } from './media.mjs';
import { safeEditorialSvg } from './automation/editorial-illustration.mjs';

const root = new URL('../', import.meta.url);
const stage = process.env.PORTAL_PUBLICATION_STAGE
  ? pathToFileURL(resolve(process.env.PORTAL_PUBLICATION_STAGE) + sep) : null;
const output = stage ? new URL('build/', stage) : new URL('.cloudflare-assets/', root);
const catalog = JSON.parse(readFileSync(stage ? new URL('catalog.json', stage) : new URL('content/approved-news.json', root), 'utf8'));
const articles = readdirSync(new URL('blog/', root), { withFileTypes: true })
  .filter(entry => entry.isFile() && /^[a-z0-9-]+\.html$/.test(entry.name))
  .map(entry => '/blog/' + entry.name);
const portalAssets = ['portal.css', 'portal.js', 'contact.js', 'media-player.js', 'icon.svg',
  'tools-center.css', 'tools-center.js', 'tool-logic.mjs', ...toolIllustrations,
  ...['ai', 'security', 'cloud', 'oss', 'guides', 'projects'].map(category => 'category-' + category + '.svg'),
  ...['hero', 'security', 'cloud'].flatMap(name => [name + '.jpg', name + '-small.jpg']),
  'video-google.svg', 'video-nvidia.svg', 'video-apple.svg', 'loopwords-illustration.svg', 'loopwords-logo2.png', 'article-node-lts.svg']
  .map(file => '/portal/' + file);
const shipping = process.argv.includes('--build');
const pages = renderPages(root, !shipping && (process.argv.includes('--live-status') || process.argv.includes('--real-news')), catalog);
for (const path of articles) pages.set(path, brandLegacyPage(readFileSync(new URL(path.slice(1), root), 'utf8')));
const newsAssets = new Map(catalog.articles.flatMap(story => approvedMedia(story).flatMap(item => [item.imageUrl,item.thumbnail].flatMap(asset => {
  const match = /^\/portal\/news-([a-f0-9]{16})-(?:\d+(?:-small)?\.webp|0\.svg)$/.exec(asset ?? '');
  if (!match) return [];
  if (match[1] !== story.id) throw new Error('Invalid article media relationship.');
  const path = asset.slice(1);
  const local = new URL(path, stage ?? root);
  const source = existsSync(local) ? local : new URL(path, root);
  if (!lstatSync(source).isFile()) throw new Error('Missing regular news image.');
  const bytes = readFileSync(source);
  const valid = asset.endsWith('.svg')
    ? item.approvedLocal === true && safeEditorialSvg(bytes.toString('utf8'))
    : bytes.length <= 2_000_000 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!valid) throw new Error('Invalid article image.');
  return [[asset, source]];
}))));
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [...pages.keys()].map(path => '<url><loc>https://erdoganozdemir.com' + path.replace(/index\.html$/, '') + '</loc></url>').join('\n') +
  '\n</urlset>\n';
pages.set('/sitemap.xml', sitemap);
const files = [...pages.keys(), '/style.css', '/erdo_guncel.png', ...portalAssets, ...newsAssets.keys()];
const directories = new Set();
for (const file of files) {
  for (let folder = posix.dirname(file); folder !== '/'; folder = posix.dirname(folder)) directories.add(folder);
}
const rewrites = new Map([
  ['/', '/index.html'],
  ['/blog/', '/blog/index.html'],
  ...files.filter(file => file.endsWith('.html')).map(file => [file.slice(0, -5), file])
]);
const canonical = new Map([['/blog', '/blog/']]);
for (const file of pages.keys()) {
  if (file === '/index.html' || !file.endsWith('/index.html')) continue;
  const directory = file.slice(0, -'index.html'.length);
  rewrites.set(directory, file);
  canonical.set(directory.slice(0, -1), directory);
}

if (shipping) {
  const commit = process.env.WORKERS_CI_COMMIT_SHA;
  const build = process.env.WORKERS_CI_BUILD_UUID;
  const provenance = [
    /^[a-f0-9]{40}$/i.test(commit ?? '') ? `  <meta name="portal-build-commit" content="${commit}">\n` : '',
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(build ?? '') ? `  <meta name="portal-build-id" content="${build}">\n` : ''
  ].join('');
  pages.set('/index.html', pages.get('/index.html').replace('</head>', provenance + '</head>'));
  const outputPath = fileURLToPath(output);
  mkdirSync(outputPath, { recursive: true });
  if (!lstatSync(outputPath).isDirectory()) {
    throw new Error('The Cloudflare output path must be a real directory.');
  }

  const publicPaths = new Set([...directories, '/_redirects', ...files]);
  for (const entry of readdirSync(outputPath, { recursive: true, withFileTypes: true })) {
    const path = '/' + relative(outputPath, join(entry.parentPath, entry.name)).split(sep).join('/');
    if (!publicPaths.has(path) || (directories.has(path) ? !entry.isDirectory() : !entry.isFile())) {
      throw new Error('Unexpected entry in .cloudflare-assets. Use a clean output directory.');
    }
  }

  for (const directory of directories) {
    mkdirSync(new URL(directory.slice(1) + '/', output), { recursive: true });
  }
  for (const file of files) {
    const destination = new URL(file.slice(1), output);
    if (pages.has(file)) {
      writeFileSync(destination, pages.get(file));
    } else {
      copyFileSync(newsAssets.get(file) ?? new URL(file.slice(1), root), destination);
    }
  }
  const rules = [
    ...Array.from(canonical, ([from, to]) => from + ' ' + to + ' 301'),
    ...Array.from(rewrites, ([from, to]) => from + ' ' + to + ' 200')
  ];
  writeFileSync(new URL('_redirects', output), rules.join('\n') + '\n');
} else {
  const draftFile = new URL('.wrangler/automation/editorial-drafts.json', root);
  const drafts = (process.argv.includes('--automation-preview') || process.argv.includes('--editorial-review')) && existsSync(draftFile)
    ? JSON.parse(readFileSync(draftFile, 'utf8')).records : [];
  const editorialReview = process.argv.includes('--editorial-review');
  const reviewImages = new Map();
  const editorialDrafts = editorialReview ? drafts.filter(item => item.origin === 'groq-draft').map(item => {
    const candidate = item.reviewCandidate;
    if (candidate?.licenseVerificationStatus !== 'pending-review' ||
        !/^[a-f0-9]{16}-\d+\.webp$/.test(candidate.file) || !candidate.file.startsWith(item.id + '-')) return item;
    const source = new URL('.wrangler/automation/review-media/' + candidate.file, root);
    if (!existsSync(source)) return item;
    const imageUrl = '/portal/review-' + candidate.file;
    reviewImages.set(imageUrl, source);
    return { ...item, article: { ...item.article, media: [
      { ...candidate, imageUrl, localReview: true }, ...(item.article.media ?? [])
    ] } };
  }) : [];
  const reviews = editorialReview
    ? renderReviewPages(root, editorialDrafts, true)
    : process.argv.includes('--automation-preview') ? renderReviewPages(root, drafts)
    : new Map();
  const contentTypes = {
    '.html': 'text/html; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8'
  };
  const port = Number(process.env.PORTAL_PREVIEW_PORT || 5100);

  createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    const url = new URL(request.url, 'http://localhost:' + port);
    if (canonical.has(url.pathname)) {
      response.writeHead(301, { Location: canonical.get(url.pathname) + url.search }).end();
      return;
    }

    const file = rewrites.get(url.pathname) ?? url.pathname;
    if (!files.includes(file) && !reviews.has(file) && !reviewImages.has(file)) {
      response.writeHead(404).end('Not found');
      return;
    }

    const source = reviewImages.get(file) ?? newsAssets.get(file) ?? new URL(file.slice(1), root);
    const generated = pages.get(file) ?? reviews.get(file);
    const rendered = generated ? Buffer.from(generated) : null;
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(file)] ?? 'text/html; charset=utf-8',
      'Content-Length': rendered ? rendered.length : statSync(source).size,
      'X-Robots-Tag': 'noindex'
    });
    response.end(request.method === 'HEAD' ? undefined : (rendered ?? readFileSync(source)));
  }).listen(port, 'localhost', () => console.log('http://localhost:' + port + '/'));
}
