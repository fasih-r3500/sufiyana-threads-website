/**
 * CLI tests: the script must run offline against the committed snapshot and must fail
 * loudly on bad input rather than writing a half-valid payload.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const script = path.join(here, '..', 'build-import.mjs')
const repoRoot = path.resolve(here, '..', '..', '..')
const snapshot = path.join(repoRoot, 'migration/p0/2026-12-11/catalog.json')

function run(args) {
  return execFileSync(process.execPath, [script, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
}

test('CLI writes a Medusa-shaped payload from the committed snapshot', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'medusa-import-')), 'import.json')
  run(['--snapshot', snapshot, '--out', out, '--summary'])
  const payload = JSON.parse(fs.readFileSync(out, 'utf8'))
  assert.equal(payload.products.length, 69)
  assert.equal(payload.categories.length, 5)
  assert.equal(payload.price_lists.length, 1)
  assert.equal(payload.meta.imported_variant_count, 95)
  assert.equal(payload.meta.imported_image_count, 221)
  assert.equal(payload.inventory_items.length, 69)
  assert.equal(payload.meta.inventory_item_count, 69)
  assert.equal(payload.meta.amount_units, 'major')
  assert.ok(fs.statSync(out).size > 50000, 'payload should be substantial')
})

test('CLI defaults to the dated snapshot and to stdout', () => {
  const payload = JSON.parse(run([]))
  assert.equal(payload.products.length, 69)
  assert.equal(payload.meta.generated_at, null)
})

test('CLI accepts --flag=value form', () => {
  const payload = JSON.parse(run(['--currency=pkr', '--uk-currency=gbp']))
  assert.equal(payload.meta.currency, 'pkr')
  assert.equal(payload.meta.uk_currency, 'gbp')
  const sc26 = payload.products.find(p => p.metadata.source_sku === 'ST-SC26-002')
  // Three sizes, one shared inventory pool.
  assert.equal(new Set(sc26.variants.map(v => v.inventory_items[0].inventory_item_key)).size, 1)
})

test('CLI --strict exits non-zero when the snapshot has known problems', () => {
  assert.throws(
    () => run(['--strict']),
    err => {
      assert.equal(err.status, 1)
      assert.match(String(err.stderr), /--strict: \d+ warning/)
      return true
    }
  )
})

test('CLI rejects a per-size inventory policy: the pool is shared, not a choice', () => {
  assert.throws(
    () => run(['--inventory-policy=even-split']),
    err => {
      assert.equal(err.status, 1)
      assert.match(String(err.stderr), /unknown flag: --inventory-policy/)
      return true
    }
  )
})

test('CLI output is byte-identical across runs', () => {
  const a = run(['--generated-at', 'fixed'])
  const b = run(['--generated-at', 'fixed'])
  assert.equal(a, b)
})
