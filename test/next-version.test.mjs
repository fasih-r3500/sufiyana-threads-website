import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';

const require = createRequire(import.meta.url);

// Intent: brief asks to move next and eslint-config-next to 16.5.3 so the
// known Next.js denial-of-service bugs no longer apply to checkout.
const TARGET_VERSION = '16.5.3';

const packageJson = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8'),
);
const lockfile = JSON.parse(
  await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'),
);

describe('Next.js security upgrade', () => {
  test('installed next and eslint-config-next resolve to 16.5.3', async () => {
    assert.equal(require('next/package.json').version, TARGET_VERSION);

    // eslint-config-next does not export its package.json, so read the installed copy.
    const installedConfig = JSON.parse(
      await readFile(new URL('../node_modules/eslint-config-next/package.json', import.meta.url), 'utf8'),
    );
    assert.equal(installedConfig.version, TARGET_VERSION);
    assert.equal(installedConfig.dependencies['@next/eslint-plugin-next'], TARGET_VERSION);
  });

  test('package.json pins the upgraded versions for the next install', () => {
    assert.equal(packageJson.dependencies.next, TARGET_VERSION);
    assert.equal(packageJson.devDependencies['eslint-config-next'], TARGET_VERSION);
  });

  test('the lockfile resolves every Next.js package to 16.5.3 with no old copy left', () => {
    const nextPackages = Object.entries(lockfile.packages).filter(([path]) =>
      /(?:^|\/)node_modules\/(?:next|eslint-config-next|@next\/(?:env|eslint-plugin-next|swc-[^/]+))$/.test(
        path,
      ),
    );
    assert.ok(nextPackages.length >= 4, 'expected next, eslint-config-next and @next runtime packages');
    for (const [path, entry] of nextPackages) {
      assert.equal(entry.version, TARGET_VERSION, `${path} is pinned to ${entry.version}`);
    }

    const stale = Object.entries(lockfile.packages)
      .filter(([, entry]) => entry.version === '16.2.4')
      .map(([path]) => path);
    assert.deepEqual(stale, []);
  });
});
