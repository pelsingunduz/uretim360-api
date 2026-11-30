// vite build'den sonra çalışır: tanıtım sayfasının HTML'ini dist/index.html içindeki
// <div id="root"></div> alanına yerleştirir, ardından geçici SSR çıktısını siler.
import { readFile, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const ssrDir = resolve(root, 'dist-ssr');
const { render } = await import(
  pathToFileURL(resolve(ssrDir, 'prerender.js')).href
);
const indexPath = resolve(root, 'dist/index.html');
const html = await readFile(indexPath, 'utf8');
const marker = '<div id="root"></div>';
if (!html.includes(marker))
  throw new Error('dist/index.html içinde root alanı yok');
const body = render();
if (!body.includes('kâğıttan')) throw new Error('Tanıtım içeriği üretilemedi');
await writeFile(
  indexPath,
  html.replace(marker, `<div id="root">${body}</div>`),
);
await rm(ssrDir, { recursive: true, force: true });

// Site haritasındaki <lastmod> tarihini güncelle (SITE_LASTMOD=YYYY-MM-DD verildiyse).
const lastmod = process.env.SITE_LASTMOD ?? '';
if (/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) {
  const sitemapPath = resolve(root, 'dist/sitemap.xml');
  const sitemap = await readFile(sitemapPath, 'utf8');
  await writeFile(
    sitemapPath,
    sitemap.replace(/<lastmod>[^<]*<\/lastmod>/g, `<lastmod>${lastmod}</lastmod>`),
  );
  console.log(`Site haritası tarihi: ${lastmod}`);
}
console.log(
  `Tanıtım sayfası HTML'e gömüldü (${Math.round(body.length / 1024)} KB).`,
);
