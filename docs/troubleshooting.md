# Troubleshooting

**"Wix API error 401"**
Your API key is missing Blog read permissions, or `WIX_API_KEY` / `WIX_SITE_ID` don't match the site you generated the key for. Regenerate the key at manage.wix.com/account/api-keys and double check the Site ID in Settings > General.

**Body scraping comes back empty**
Your Wix theme wraps the post body in a different container than the default selector expects. Open a live post, inspect the HTML, and update `ARTICLE_SELECTOR` in `2-scrape-bodies.mjs`.

**Some posts fail during body scraping**
Check `output/scrape-failed.json` for the list. Common causes: the post was unpublished/private, or a temporary network blip. Re-running `2-scrape-bodies.mjs` only re-scrapes what's missing.

**Images downloading with weird filenames**
Wix CDN URLs sometimes include transform parameters in the path. If `filenameFor()` in `4-download-body-images.mjs` or `5-scrape-all-assets.mjs` produces odd names, adjust the parsing to fit your URLs — print a few example URLs first with `console.log` to see the pattern.

**Rate limiting**
The Wix Blog API and your own site both have practical rate limits. If you're seeing 429s, add a longer delay between requests in the relevant script (search for `setTimeout`).

**Media Manager PDFs and videos are missing**
This toolkit only crawls for `static.wixstatic.com` image URLs. PDFs, videos, and other documents in the Media Manager have no bulk export — do a manual pass through the Media Manager UI before canceling your Wix plan.
