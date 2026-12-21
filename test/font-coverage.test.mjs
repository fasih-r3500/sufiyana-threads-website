import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { woff2Codepoints } from './woff2-cmap.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Intent: the shop's 83 product names carry Urdu spellings, so the subset font
// kept in public/fonts must contain every character those spellings use.
describe('Urdu name font coverage', () => {
  const names = fs
    .readFileSync(path.join(root, 'test/fixtures/urdu-names-83.txt'), 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const codepoints = woff2Codepoints(
    path.join(root, 'public/fonts/noto-nastaliq-urdu-subset.woff2'),
  );

  test('covers every character of all 83 confirmed Urdu names', () => {
    assert.equal(names.length, 83);
    const missing = new Map();
    for (const name of names) {
      for (const character of name) {
        const cp = character.codePointAt(0);
        if (!codepoints.has(cp)) {
          missing.set(cp, [...(missing.get(cp) ?? []), name]);
        }
      }
    }
    assert.deepEqual(
      [...missing.keys()].map((cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`),
      [],
    );
  });

  test('includes the space and the 36 Urdu letters the names use', () => {
    assert.equal(codepoints.size, 37);
    assert.ok(codepoints.has(0x20));
    assert.ok(codepoints.has(0x200c));
  });
});
