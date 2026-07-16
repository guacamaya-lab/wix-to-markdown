// config.mjs — shared settings for the migration toolkit.
// All values are read from environment variables so no credentials
// ever get committed to the repo. Copy .env.example to .env and fill
// in your own values, or export them in your shell.

import 'dotenv/config';

function required(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing required environment variable: ${name}`);
    console.error('Copy .env.example to .env and fill in your values, or export it in your shell.');
    process.exit(1);
  }
  return value;
}

export const config = {
  // Your Wix site ID. Find it in Wix Studio under Settings > General > Site ID,
  // or in the URL of your Wix dashboard (manage.wix.com/dashboard/<SITE_ID>/...).
  siteId: required('WIX_SITE_ID'),

  // A Wix API key with Blog read permissions.
  // Create one at manage.wix.com/account/api-keys
  apiKey: required('WIX_API_KEY'),

  // The live URL of your Wix blog, used for scraping rendered post bodies
  // and any Media Manager assets not exposed via the API.
  // e.g. https://www.example.org
  siteUrl: required('WIX_SITE_URL'),

  // Where output files get written. Defaults to ./output
  outputDir: process.env.OUTPUT_DIR || './output',
};
