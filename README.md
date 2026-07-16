# wix-to-markdown

Export your entire Wix blog to Markdown — posts, images, and all assets. Works with Astro, Hugo, Jekyll, and any static site generator.

Built by [Guacamaya Lab](https://guacamayalab.com) out of a real migration (Wix → Astro 7) where the biggest risk wasn't the rebuild — it was silently losing content on the way out. This toolkit exists so that doesn't happen to you.

## What it does

Wix doesn't give you a clean export. Blog content lives behind a proprietary rich-content format, and images/logos/team photos live scattered across the Media Manager and rendered pages with no bulk-download option. This toolkit runs a five-step pipeline that gets everything out in a format any static site generator can read:

1. **`1-fetch-posts.mjs`** — Pulls all post metadata (title, slug, date, categories, tags, cover image) via the official Wix Blog REST API.
2. **`2-scrape-bodies.mjs`** — Crawls each post's *live rendered URL* and converts the actual HTML body to clean Markdown. This sidesteps Wix's proprietary rich-content JSON entirely, which is more reliable than trying to parse it directly.
3. **`3-fix-categories.mjs`** — The API returns categories and tags as opaque IDs. This resolves them to readable names in your front matter.
4. **`4-download-body-images.mjs`** — Downloads every image referenced inside post bodies and rewrites the Markdown to point at local copies instead of Wix's CDN.
5. **`5-scrape-all-assets.mjs`** — Sweeps your other live pages (home, about, team, etc.) for logos, team photos, and page images that never appear in a blog post but that you still need before you can safely cancel your Wix plan.

Every step is idempotent — re-run any script as many times as you want. Already-downloaded files are skipped, so you can fix one failure and re-run the whole pipeline without re-downloading everything.

## Requirements

- Node.js 18 or later
- A Wix API key with Blog read permissions ([create one here](https://manage.wix.com/account/api-keys))
- Your Wix Site ID (Settings > General > Site ID in Wix Studio)

## Setup

```bash
git clone https://github.com/guacamayalab/wix-to-markdown.git
cd wix-to-markdown
npm install
cp .env.example .env
```

Fill in `.env`:

```
WIX_SITE_ID=your-site-id
WIX_API_KEY=your-api-key
WIX_SITE_URL=https://www.yoursite.com
```

## Usage

Run the full pipeline in order:

```bash
npm run migrate
```

Or step by step, checking output between each:

```bash
npm run fetch-posts        # → output/posts.json
npm run scrape-bodies      # → output/markdown/*.md
npm run fix-categories     # rewrites front matter in place
npm run download-body-images  # → output/assets/body/*
npm run scrape-assets      # → output/assets/logos, /team, /pages
```

## Output structure

```
output/
├── posts.json                    # raw API metadata
├── markdown/
│   ├── your-first-post.md        # front matter + converted body
│   └── ...
├── assets/
│   ├── body/                     # images referenced inside post content
│   ├── logos/
│   ├── team/
│   ├── pages/
│   └── manifest.json             # what was found and where it landed
├── scrape-failed.json            # posts that failed body extraction, if any
├── image-download-failed.json    # images that failed to download, if any
```

Each Markdown file has front matter ready to drop into most static site generators:

```yaml
---
title: "Your Post Title"
slug: "your-post-title"
date: 2024-03-15T00:00:00Z
excerpt: "A short summary of the post."
category: ["News"]
tag: ["Community", "Update"]
coverImage: "https://static.wixstatic.com/..."
---

Your converted post body, in clean Markdown.
```

## Before you cancel your Wix plan

Run `5-scrape-all-assets.mjs` until it reports 0 new downloads and 0 failures — that means the crawler found nothing left to grab. Then do **one manual check**: open your Wix Media Manager and look for any PDFs, videos, or documents. Those aren't images, so no crawler can catch them automatically, and Wix doesn't offer a bulk export for the Media Manager either.

## Customizing for your site

- **`ARTICLE_SELECTOR`** in `2-scrape-bodies.mjs` — Wix blog themes vary in which container wraps the post body. If body extraction comes back empty, inspect a live post's HTML and adjust the selector.
- **`PAGES_TO_SCAN`** in `5-scrape-all-assets.mjs` — add every non-blog page path on your site so nothing gets missed.
- **`CATEGORY_RULES`** in `5-scrape-all-assets.mjs` — pattern-matches filenames into folders (logos, team, etc.); add your own rules if your asset naming differs.

## Why not just use the Wix rich-content export?

The Wix Blog API can return a `richContent` field, but it's Wix's own JSON block format — not portable, and converting it faithfully to Markdown means reimplementing Wix's renderer. Scraping the *rendered* HTML and converting that with [Turndown](https://github.com/mixmark-io/turndown) is more reliable in practice: what you see on your live site is what you get in Markdown.

## License

MIT — see [LICENSE](./LICENSE).

## Contributing

Issues and PRs welcome. If your Wix theme needs a different `ARTICLE_SELECTOR` or asset pattern, contributing that back helps the next person migrating off Wix.
