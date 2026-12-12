import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NEXT_PUBLIC_MEDIA_BASE_URL = 'https://media.sufiyanathreads.com';

const { rewriteMediaHost } = await import('../lib/media.js');

test('a bare r2.dev bucket URL is served through the media domain', () => {
  assert.equal(
    rewriteMediaHost(
      'https://pub-example123.r2.dev/SC26/ST-SC26-051/front.jpg',
    ),
    'https://media.sufiyanathreads.com/SC26/ST-SC26-051/front.jpg',
  );
});

test('query strings and paths are preserved', () => {
  assert.equal(
    rewriteMediaHost('https://pub-abc123.r2.dev/a/b.png?width=640&v=2'),
    'https://media.sufiyanathreads.com/a/b.png?width=640&v=2',
  );
});

test('a URL already on the media domain is untouched', () => {
  const url = 'https://media.sufiyanathreads.com/AC26/ST-AC26-001/1.png';
  assert.equal(rewriteMediaHost(url), url);
});

test('other hosts and relative paths are untouched', () => {
  assert.equal(
    rewriteMediaHost('https://example.com/photo.jpg'),
    'https://example.com/photo.jpg',
  );
  assert.equal(rewriteMediaHost('/sample/sc26-051-1.jpg'), '/sample/sc26-051-1.jpg');
  assert.equal(rewriteMediaHost(null), null);
  assert.equal(rewriteMediaHost(''), '');
});
