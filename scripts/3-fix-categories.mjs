// 3-fix-categories.mjs
//
// The Wix Blog API returns categories and tags as opaque IDs
// (categoryIds, tagIds), not names. This script fetches the category and
// tag catalogs, builds an ID → name lookup, and rewrites the front matter
// in every Markdown file to use readable names instead of IDs.
//
// Usage: node scripts/3-fix-categories.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.mjs';

async function fetchAll(endpoint, key) {
  const res = await fetch(`https://www.wixapis.com/blog/v3/${endpoint}?paging.limit=100`, {
    headers: {
      Authorization: config.apiKey,
      'wix-site-id': config.siteId,
    },
  });
  if (!res.ok) {
    throw new Error(`Wix API error fetching ${endpoint}: ${res.status}`);
  }
  const data = await res.json();
  return data[key] || [];
}

function buildLookup(items) {
  const map = new Map();
  for (const item of items) map.set(item.id, item.label || item.name || item.id);
  return map;
}

function replaceIdsInFrontMatter(content, field, lookup) {
  const re = new RegExp(`^${field}: \\[(.*)\\]$`, 'm');
  return content.replace(re, (match, idsStr) => {
    const ids = idsStr
      .split(',')
      .map((s) => s.trim().replace(/^"|"$/g, ''))
      .filter(Boolean);
    const names = ids.map((id) => lookup.get(id) || id);
    return `${field.replace('Ids', '')}: [${names.map((n) => `"${n}"`).join(', ')}]`;
  });
}

async function main() {
  console.log('Fetching categories and tags...');
  const [categories, tags] = await Promise.all([
    fetchAll('categories', 'categories'),
    fetchAll('tags', 'tags'),
  ]);

  const categoryLookup = buildLookup(categories);
  const tagLookup = buildLookup(tags);
  console.log(`Resolved ${categoryLookup.size} categories, ${tagLookup.size} tags.`);

  const mdDir = path.join(config.outputDir, 'markdown');
  const files = (await fs.readdir(mdDir)).filter((f) => f.endsWith('.md'));

  for (const file of files) {
    const filePath = path.join(mdDir, file);
    let content = await fs.readFile(filePath, 'utf-8');
    content = replaceIdsInFrontMatter(content, 'categoryIds', categoryLookup);
    content = replaceIdsInFrontMatter(content, 'tagIds', tagLookup);
    await fs.writeFile(filePath, content);
  }

  console.log(`Updated front matter in ${files.length} files.`);
  console.log('Next: node scripts/4-download-body-images.mjs');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
