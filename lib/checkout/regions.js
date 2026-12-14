/**
 * The selling regions the checkout builds its country list from.
 *
 * The store owns regions, their currencies and which countries they cover. The
 * checkout never hardcodes a lane, a price or a currency: it reads
 * `GET /store/regions` and lets the store answer.
 *
 * Pure functions over a `regions` array so the address rule and its tests do
 * not need a network.
 */

function countriesOf(region) {
  return Array.isArray(region?.countries) ? region.countries : [];
}

/**
 * Every country the shop can deliver to, with the region that will price the
 * cart. First entry wins when two regions claim the same country.
 */
export function checkoutCountries(regions = []) {
  const seen = new Set();
  const countries = [];

  for (const region of regions ?? []) {
    for (const country of countriesOf(region)) {
      const code = String(country?.iso_2 ?? '').toLowerCase();
      if (!code || seen.has(code)) continue;
      seen.add(code);
      countries.push({
        code,
        name: country.display_name || country.name || code.toUpperCase(),
        regionId: region.id,
        currencyCode: region.currency_code,
      });
    }
  }

  // Pakistan then the United Kingdom first, then alphabetical: the two lanes the
  // shop actually sells to today lead the list.
  const rank = (code) => (code === 'pk' ? 0 : code === 'gb' ? 1 : 2);
  return countries.sort(
    (a, b) => rank(a.code) - rank(b.code) || a.name.localeCompare(b.name, 'en'),
  );
}

/** The region that covers a country, or null when the shop does not deliver there. */
export function regionForCountry(regions = [], countryCode) {
  const wanted = String(countryCode ?? '').toLowerCase();
  if (!wanted) return null;
  return (
    (regions ?? []).find((region) =>
      countriesOf(region).some((country) => String(country?.iso_2).toLowerCase() === wanted),
    ) ?? null
  );
}

/**
 * The region a new cart starts in: Pakistan when it exists (that is where the
 * shop's warehouse and PKR prices are), otherwise any PKR region, otherwise the
 * first region the store returns. Never a currency invented by the storefront.
 */
export function defaultRegion(regions = []) {
  const list = regions ?? [];
  const pakistan = regionForCountry(list, 'pk');
  if (pakistan) return pakistan;
  const pkr = list.find((region) => String(region.currency_code).toLowerCase() === 'pkr');
  return pkr ?? list[0] ?? null;
}
