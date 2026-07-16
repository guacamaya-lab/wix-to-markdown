// 4-download-body-images.mjs
//
// Scans every Markdown file for image URLs (Wix static.wixstatic.com links
// pulled in during the HTML-to-Markdown conversion), downloads each image
// into output/assets/body/, and rewrites the Markdown to point at the
// local copy instead of Wix's CDN. Safe to re-run — already-downloaded
// files are skipped.
//
// Usage: node scripts/4-download-body-images.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.mjs';

const IMG_RE = /!\[([^\]]*)\]\((https:\/\/static\.wixstatic\.com[^\s)]+)\)/g;

function filenameFor(url) {
  const u = new URL(url);
  const base = path.basename(u.pathname);
  return base || `image-${Date.now()}.jpg`;
}

async function downloadImage(url, destPath) {
  try {
    await fs.access(destPath);
    return true; // already downloaded
  } catch {
    // not present, continue to download
  }

  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`  Failed (${res.status}): ${url}`);
    return false;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(destPath, buf);
  return true;
}

async function main() {
  const mdDir = path.join(config.outputDir, 'markdown');
  const assetsDir = path.join(config.outputDir, 'assets', 'body');
  await fs.mkdir(assetsDir, { recursive: true });

  const files = (await fs.readdir(mdDir)).filter((f) => f.endsWith('.md'));
  const failed = [];
  let downloaded = 0;

  for (const file of files) {
    const filePath = path.join(mdDir, file);
    let content = await fs.readFile(filePath, 'utf-8');
    let changed = false;

    const matches = [...content.matchAll(IMG_RE)];
    for (const [full, alt, url] of matches) {
      const filename = filenameFor(url);
      const destPath = path.join(assetsDir, filename);

      console.log(`Downloading: ${filename}`);
      const ok = await downloadImage(url, destPath);
      if (ok) {
        content = content.replace(full, `![${alt}](../assets/body/${filename})`);
        changed = true;
        downloaded++;
      } else {
        failed.push({ file, url });
      }
    }

    if (changed) {
      await fs.writeFile(filePath, content);
    }
  }

  console.log(`\nDownloaded/verified ${downloaded} images to ${assetsDir}`);

  if (failed.length) {
    await fs.writeFile(
      path.join(config.outputDir, 'image-download-failed.json'),
      JSON.stringify(failed, null, 2)
    );
    console.log(`${failed.length} images failed — see output/image-download-failed.json`);
  }

  console.log('Next: node scripts/5-scrape-all-assets.mjs');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
