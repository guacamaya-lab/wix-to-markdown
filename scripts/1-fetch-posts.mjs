// 1-fetch-posts.mjs
//
// Pulls every post from your Wix blog via the Wix Blog REST API and
// writes them to output/posts.json. This is the metadata pass — titles,
// slugs, dates, categories, tags, cover images, and the raw rich-content
// body. Run 2-scrape-bodies.mjs afterward to fill in any content the API
// truncates or renders as Wix's proprietary rich-content format.
//
// Usage: node scripts/1-fetch-posts.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.mjs';

const API_BASE = 'https://www.wixapis.com/blog/v3/posts';
const PAGE_SIZE = 100;

async function fetchPage(offset) {
  const res = await fetch(`${API_BASE}?paging.limit=${PAGE_SIZE}&paging.offset=${offset}&fieldsets=RICH_CONTENT,URL`, {
    headers: {
      Authorization: config.apiKey,
      'wix-site-id': config.siteId,
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Wix API error ${res.status}: ${body}`);
  }

  return res.json();
}

async function fetchAllPosts() {
  const posts = [];
  let offset = 0;

  while (true) {
    console.log(`Fetching posts ${offset}–${offset + PAGE_SIZE}...`);
    const data = await fetchPage(offset);
    const batch = data.posts || [];
    posts.push(...batch);

    if (batch.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return posts;
}

async function main() {
  await fs.mkdir(config.outputDir, { recursive: true });

  const posts = await fetchAllPosts();
  console.log(`Fetched ${posts.length} posts.`);

  const outPath = path.join(config.outputDir, 'posts.json');
  await fs.writeFile(outPath, JSON.stringify(posts, null, 2));
  console.log(`Wrote ${outPath}`);
  console.log('Next: node scripts/2-scrape-bodies.mjs');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
