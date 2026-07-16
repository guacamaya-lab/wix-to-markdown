// 5-scrape-all-assets.mjs
//
// Blog posts aren't the only place images live on a Wix site — logos,
// team photos, and page background images all sit in the Media Manager
// and are referenced across your site's non-blog pages. This script
// crawls a list of live page URLs, collects every static.wixstatic.com
// image it finds, and downloads them into categorized folders so nothing
// gets left behind before you cancel your Wix plan.
//
// Configure PAGES_TO_SCAN below with the other pages on your site
// (home, about, team, etc). Safe to re-run — already-downloaded files
// are skipped, and a manifest + failed list are written so you can
// verify everything landed before deleting the Wix site.
//
// Usage: node scripts/5-scrape-all-assets.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { config } from './config.mjs';

// Add every non-blog page path you want swept for images.
// Blog post pages are already covered by 4-download-body-images.mjs.
const PAGES_TO_SCAN = ['/', '/about', '/team', '/contact'];

const CATEGORY_RULES = [
  { match: /logo/i, folder: 'logos' },
  { match: /team|staff|founder/i, folder: 'team' },
];

const IMG_URL_RE = /https:\/\/static\.wixstatic\.com\/media\/[^\s"')]+/g;

function categorize(url) {
  for (const rule of CATEGORY_RULES) {
    if (rule.match.test(url)) return rule.folder;
  }
  return 'pages';
}

function filenameFor(url) {
  const clean = url.split('#')[0];
  const base = path.basename(new URL(clean).pathname);
  return base || `asset-${Date.now()}.jpg`;
}

async function collectUrlsFromPage(pagePath) {
  const url = new URL(pagePath, config.siteUrl).toString();
  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`  Could not fetch ${url}: ${res.status}`);
    return [];
  }
  const html = await res.text();
  const $ = cheerio.load(html);

  const found = new Set();

  // Direct <img> tags.
  $('img[src]').each((_, el) => {
    const src = $(el).attr('src');
    if (src?.includes('static.wixstatic.com')) found.add(src);
  });

  // Background images and anything else embedded in raw HTML/CSS.
  const matches = html.match(IMG_URL_RE) || [];
  matches.forEach((m) => found.add(m));

  return [...found];
}

async function downloadAsset(url, destPath) {
  try {
    await fs.access(destPath);
    return 'skipped';
  } catch {
    // continue
  }
  const res = await fetch(url);
  if (!res.ok) return 'failed';
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(destPath, buf);
  return 'downloaded';
}

async function main() {
  const assetsRoot = path.join(config.outputDir, 'assets');
  await fs.mkdir(assetsRoot, { recursive: true });

  const manifest = {};
  const failed = [];

  for (const pagePath of PAGES_TO_SCAN) {
    console.log(`Scanning: ${pagePath}`);
    const urls = await collectUrlsFromPage(pagePath);
    console.log(`  Found ${urls.length} image URLs`);

    for (const url of urls) {
      const folder = categorize(url);
      const folderPath = path.join(assetsRoot, folder);
      await fs.mkdir(folderPath, { recursive: true });

      const filename = filenameFor(url);
      const destPath = path.join(folderPath, filename);
      const result = await downloadAsset(url, destPath);

      manifest[url] = { folder, filename, result };
      if (result === 'failed') failed.push(url);
    }
  }

  await fs.writeFile(
    path.join(assetsRoot, 'manifest.json'),
    JSON.stringify(manifest, null, 2)
  );

  if (failed.length) {
    await fs.writeFile(
      path.join(assetsRoot, 'failed.json'),
      JSON.stringify(failed, null, 2)
    );
  }

  const downloadedCount = Object.values(manifest).filter((m) => m.result === 'downloaded').length;
  console.log(`\nDownloaded ${downloadedCount} new assets into ${assetsRoot}`);
  console.log(`Manifest: ${path.join(assetsRoot, 'manifest.json')}`);
  if (failed.length) {
    console.log(`${failed.length} failed — see ${path.join(assetsRoot, 'failed.json')}`);
  }
  console.log('\nRun this script again any time — already-downloaded files are skipped.');
  console.log('When it reports 0 new downloads and 0 failures, do a final manual check of');
  console.log('your Wix Media Manager for any PDFs or documents — those aren\'t caught by');
  console.log('this crawler — then it\'s safe to cancel your Wix plan.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
