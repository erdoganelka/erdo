import { createServer } from 'node:http';
import { copyFileSync, lstatSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPortal } from './render-portal.mjs';

const root = new URL('../', import.meta.url);
const output = new URL('.cloudflare-assets/', root);
const articles = readdirSync(new URL('blog/', root), { withFileTypes: true })
  .filter(entry => entry.isFile() && /^[a-z0-9-]+\.html$/.test(entry.name))
  .map(entry => '/blog/' + entry.name);
const portalAssets = ['portal.css', 'portal.js', 'contact.js', 'icon.svg', 'hero.jpg', 'security.jpg', 'cloud.jpg', 'open.jpg']
  .map(file => '/portal/' + file);
const directories = new Set(['/blog', '/portal']);
const files = ['/index.html', '/about.html', '/contact.html', '/style.css', '/erdo_guncel.png', ...articles, ...portalAssets];
const rewrites = new Map([
  ['/', '/index.html'],
  ['/blog/', '/blog/index.html'],
  ...files.filter(file => file.endsWith('.html')).map(file => [file.slice(0, -5), file])
]);

if (process.argv.includes('--build')) {
  const outputPath = fileURLToPath(new URL('.cloudflare-assets', root));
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
    if (file === '/index.html') {
      writeFileSync(destination, renderPortal(root));
    } else {
      copyFileSync(new URL(file.slice(1), root), destination);
    }
  }
  const rules = ['/blog /blog/ 301', ...Array.from(rewrites, ([from, to]) => from + ' ' + to + ' 200')];
  writeFileSync(new URL('_redirects', output), rules.join('\n') + '\n');
} else {
  const contentTypes = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.js': 'text/javascript; charset=utf-8'
  };
  const port = Number(process.env.PORTAL_PREVIEW_PORT || 5100);

  createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    const url = new URL(request.url, 'http://localhost:' + port);
    if (url.pathname === '/blog') {
      response.writeHead(301, { Location: '/blog/' + url.search }).end();
      return;
    }

    const file = rewrites.get(url.pathname) ?? url.pathname;
    if (!files.includes(file)) {
      response.writeHead(404).end('Not found');
      return;
    }

    const source = new URL(file.slice(1), root);
    const rendered = file === '/index.html' ? Buffer.from(renderPortal(root)) : undefined;
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(file)],
      'Content-Length': rendered ? rendered.length : statSync(source).size
    });
    response.end(request.method === 'HEAD' ? undefined : (rendered ?? readFileSync(source)));
  }).listen(port, 'localhost', () => console.log('http://localhost:' + port + '/'));
}
