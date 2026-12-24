// Shoppers on a production vercel.app address are moved to the shop's domain before they
// shop; pull request previews, also on vercel.app, stay where they are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import testing from 'next/experimental/testing/server.js';
import nextConfig from '../next.config.mjs';

const respond = (url) =>
  testing.unstable_getResponseFromNextConfig({ url, nextConfig });

const PRODUCTION = [
  'sufiyana-threads-website-nine.vercel.app',
  'sufiyana-threads-website-sufiyana.vercel.app',
  'sufiyana-threads-website-git-main-sufiyana.vercel.app',
  'sufiyana-threads-website.vercel.app',
];

test('every production vercel.app host redirects to the same page on the shop domain', async () => {
  for (const host of PRODUCTION) {
    for (const path of ['/', '/checkout', '/WC26/ST-WC26-010?size=M']) {
      const response = await respond(`https://${host}${path}`);
      assert.equal(response.status, 307, `${host}${path}`);
      assert.equal(response.headers.get('location'), `https://sufiyanathreads.com${path}`);
    }
  }
});

test('previews, the shop domain and local runs are not redirected', async () => {
  for (const host of [
    'sufiyana-threads-website-git-inf-some-change-1a2b-sufiyana.vercel.app',
    'sufiyana-threads-website-git-main-fix-sufiyana.vercel.app',
    'sufiyana-threads-website-qenlag071-sufiyana.vercel.app',
    'sufiyana-threads-website-git-staging-sufiyana.vercel.app',
    'x-sufiyana-threads-website-nine.vercel.app',
    'sufiyana-threads-website-nine.vercel.app.example.com',
    'sufiyanathreads.com',
    'www.sufiyanathreads.com',
    'localhost:3000',
  ]) {
    const response = await respond(`https://${host}/checkout`);
    assert.equal(response.headers.get('location'), null, host);
  }
});
