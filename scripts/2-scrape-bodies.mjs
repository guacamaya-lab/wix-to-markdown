// 2-scrape-bodies.mjs
//
// Wix's rich-content JSON format is proprietary and painful to convert
// directly. It's more reliable to crawl the *rendered* live post and
// convert the actual HTML to Markdown with Turndown. This script reads
// output/posts.json, visits each post's live URL, extracts the article
// body, and writes clean Markdown files to output/markdown/<slug>.md.
//
// Usage: node scripts/2-scrape-bodies.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import * as cheerio from 'cheerio';
import TurndownService from 'turndown';
import { config } from './config.mjs';

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
});

// Wix blog articles render inside this container across most templates.
// If your theme differs, inspect a live post and adjust this selector.
const ARTICLE_SELECTOR = 'article, [data-hook="post-content"], .blog-post-content';

function slugify(post) {
  return post.slug || post.url?.path?.split('/').filter(Boolean).pop() || post.id;
}

async function scrapeBody(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status}`);
  }
  const html = await res.text();
  const $ = cheerio.load(html);

  const article = $(ARTICLE_SELECTOR).first();
  if (article.length === 0) {
    console.warn(`  Could not find article body at ${url} — check ARTICLE_SELECTOR.`);
    return '';
  }

  // Strip script/style/nav noise that sometimes gets caught in broad selectors.
  article.find('script, style, nav, .comments, .share-buttons').remove();

  return turndown.turndown(article.html() || '');
}

function frontMatter(post) {
  const lines = [
    '---',
    `title: "${(post.title || '').replace(/"/g, '\\"')}"`,
    `slug: "${slugify(post)}"`,
    `date: ${post.firstPublishedDate || post.publishedDate || ''}`,
    `excerpt: "${(post.excerpt || '').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`,
  ];
  if (post.categoryIds?.length) {
    lines.push(`categoryIds: [${post.categoryIds.map((c) => `"${c}"`).join(', ')}]`);
  }
  if (post.tagIds?.length) {
    lines.push(`tagIds: [${post.tagIds.map((t) => `"${t}"`).join(', ')}]`);
  }
  if (post.coverMedia?.image?.url) {
    lines.push(`coverImage: "${post.coverMedia.image.url}"`);
  }
  lines.push('---', '');
  return lines.join('\n');
}

async function main() {
  const postsPath = path.join(config.outputDir, 'posts.json');
  const posts = JSON.parse(await fs.readFile(postsPath, 'utf-8'));

  const mdDir = path.join(config.outputDir, 'markdown');
  await fs.mkdir(mdDir, { recursive: true });

  const failed = [];

  for (const post of posts) {
    const slug = slugify(post);
    const livePath = post.url?.path;
    if (!livePath) {
      console.warn(`Skipping "${post.title}" — no live URL path in post data.`);
      failed.push({ slug, reason: 'no-url' });
      continue;
    }

    const url = new URL(livePath, config.siteUrl).toString();
    console.log(`Scraping: ${url}`);

    try {
      const markdown = await scrapeBody(url);
      const content = frontMatter(post) + markdown + '\n';
      await fs.writeFile(path.join(mdDir, `${slug}.md`), content);
    } catch (err) {
      console.warn(`  Failed: ${err.message}`);
      failed.push({ slug, reason: err.message });
    }

    // Be polite to your own server.
    await new Promise((r) => setTimeout(r, 300));
  }

  if (failed.length) {
    await fs.writeFile(
      path.join(config.outputDir, 'scrape-failed.json'),
      JSON.stringify(failed, null, 2)
    );
    console.log(`\n${failed.length} posts failed — see output/scrape-failed.json`);
    console.log('Re-run this script any time; already-converted posts are simply overwritten.');
  }

  console.log(`\nDone. Markdown files in ${mdDir}`);
  console.log('Next: node scripts/3-fix-categories.mjs');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
