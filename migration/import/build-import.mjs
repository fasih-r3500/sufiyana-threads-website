#!/usr/bin/env node
/**
 * Build a Medusa-shaped import payload from a catalog snapshot.
 *
 * Offline by design: reads one JSON file, writes one JSON file. No network, no database,
 * no Medusa install required.
 *
 *   node migration/import/build-import.mjs \
 *     --snapshot migration/p0/2026-12-11/catalog.json \
 *     --out /tmp/medusa-import.json
 *
 * Flags (all optional except --snapshot):
 *   --snapshot <path>      catalog snapshot; defaults to migration/p0/2026-12-11/catalog.json
 *   --out <path>           output file; defaults to stdout
 *   --currency <code>      list currency, default pkr
 *   --uk-currency <code>   secondary currency, default gbp
 *   --image-base <url>     public image base, default the Supabase product-images bucket
 *   --inventory-policy <p> first-size | even-split | per-variant      (default first-size)
 *   --generated-at <iso>   stamp for meta.generated_at (default: omitted, so output is reproducible)
 *   --strict               exit 1 if any warning was emitted
 *   --summary              print a warning summary to stderr
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildImport, summarizeWarnings, DEFAULTS } from './lib/transform.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..')

function parseArgs(argv) {
  const args = {
    snapshot: path.join(repoRoot, 'migration/p0/2026-12-11/catalog.json'),
    out: null,
    currency: DEFAULTS.currency,
    ukCurrency: DEFAULTS.ukCurrency,
    imageBase: DEFAULTS.imageBase,
    inventoryPolicy: DEFAULTS.inventoryPolicy,
    generatedAt: null,
    strict: false,
    summary: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    // Support both `--flag value` and `--flag=value`.
    const [arg, inlineValue] = argv[i].split(/=(.*)/s)
    const next = () => {
      if (inlineValue !== undefined) return inlineValue
      const value = argv[++i]
      if (value === undefined) throw new Error(`${arg} requires a value`)
      return value
    }
    switch (arg) {
      case '--snapshot': args.snapshot = next(); break
      case '--out': args.out = next(); break
      case '--currency': args.currency = next(); break
      case '--uk-currency': args.ukCurrency = next(); break
      case '--image-base': args.imageBase = next(); break
      case '--inventory-policy': args.inventoryPolicy = next(); break
      case '--generated-at': args.generatedAt = next(); break
      case '--strict': args.strict = true; break
      case '--summary': args.summary = true; break
      case '-h':
      case '--help':
        process.stdout.write(fs.readFileSync(new URL(import.meta.url), 'utf8').split('*/')[0] + '*/\n')
        process.exit(0)
        break
      default:
        throw new Error(`unknown flag: ${arg}`)
    }
  }
  if (!['first-size', 'even-split', 'per-variant'].includes(args.inventoryPolicy)) {
    throw new Error(`--inventory-policy must be first-size, even-split or per-variant (got ${args.inventoryPolicy})`)
  }
  return args
}

const args = parseArgs(process.argv.slice(2))
const snapshot = JSON.parse(fs.readFileSync(args.snapshot, 'utf8'))
const payload = buildImport(snapshot, {
  currency: args.currency,
  ukCurrency: args.ukCurrency,
  imageBase: args.imageBase,
  inventoryPolicy: args.inventoryPolicy,
  generatedAt: args.generatedAt,
})
const json = JSON.stringify(payload, null, 2) + '\n'

if (args.out) {
  fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true })
  fs.writeFileSync(args.out, json)
} else {
  process.stdout.write(json)
}

if (args.summary || args.strict) {
  const summary = summarizeWarnings(payload.warnings)
  process.stderr.write(`products: ${payload.meta.imported_product_count}  variants: ${payload.meta.imported_variant_count}  images: ${payload.meta.imported_image_count}  categories: ${payload.meta.category_count}\n`)
  for (const entry of summary) {
    process.stderr.write(`  ${entry.code}: ${entry.count}\n`)
  }
  if (payload.price_lists.length) {
    process.stderr.write(`  price_list_prices: ${payload.price_lists[0].prices.length}\n`)
  }
}
if (args.strict && payload.warnings.length) {
  process.stderr.write(`--strict: ${payload.warnings.length} warning(s)\n`)
  process.exit(1)
}
