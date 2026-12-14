/**
 * Delivery address rules, shared by the checkout form (client) and the server
 * action that saves the cart (server).
 *
 * The two countries the shop sells to have different required fields:
 *
 *   Pakistan        the city is chosen from a fixed list (Karachi first, then
 *                   the cities the shop sells to). The province follows the
 *                   city, because the store's Karachi delivery zone is matched
 *                   on country `pk`, province `SD` and city `Karachi` — a
 *                   typed province must never be able to break that match. A
 *                   city the shop has not listed is still allowed, and then a
 *                   province is asked for.
 *   United Kingdom  a postcode is required; province is not used (the UK
 *                   delivery zone is matched on the country alone).
 *
 * Everything here is pure and client-safe: no secret, no store call. The store
 * still decides what a delivery costs and which options exist for the address.
 */

/** Provinces as the store's shipping zones name them (ISO 3166-2:PK codes). */
export const PK_PROVINCES = [
  {
    code: 'SD',
    name: 'Sindh',
    cities: ['Karachi', 'Hyderabad', 'Sukkur', 'Larkana', 'Nawabshah', 'Mirpur Khas', 'Jacobabad', 'Shikarpur'],
  },
  {
    code: 'PB',
    name: 'Punjab',
    cities: ['Lahore', 'Rawalpindi', 'Faisalabad', 'Multan', 'Gujranwala', 'Sialkot', 'Bahawalpur', 'Sargodha', 'Sheikhupura', 'Jhelum'],
  },
  {
    code: 'KP',
    name: 'Khyber Pakhtunkhwa',
    cities: ['Peshawar', 'Mardan', 'Abbottabad', 'Mingora', 'Kohat', 'Dera Ismail Khan'],
  },
  {
    code: 'BA',
    name: 'Balochistan',
    cities: ['Quetta', 'Gwadar', 'Turbat', 'Khuzdar', 'Chaman'],
  },
  { code: 'IS', name: 'Islamabad Capital Territory', cities: ['Islamabad'] },
  { code: 'GB', name: 'Gilgit-Baltistan', cities: ['Gilgit', 'Skardu', 'Hunza'] },
  { code: 'JK', name: 'Azad Jammu and Kashmir', cities: ['Muzaffarabad', 'Mirpur', 'Rawalakot'] },
  { code: 'TA', name: 'Federally Administered Tribal Areas', cities: ['Parachinar', 'Wana'] },
];

/**
 * Every city the city select offers for Pakistan, Karachi first.
 *
 * The store's Karachi zone is the one lane that changes what a buyer can do
 * (cash on delivery), so Karachi leads the list and the rest follow in the
 * shop's own province order. Each entry carries the province it belongs to, so
 * the form never has to guess and the server can re-derive it.
 */
export const PK_CITIES = PK_PROVINCES.flatMap((province) =>
  province.cities.map((city) => ({ city, province: province.code })),
).sort((a, b) =>
  a.city === 'Karachi' ? -1 : b.city === 'Karachi' ? 1 : 0,
);

/** The value the city select submits for "a city the shop has not listed". */
export const OTHER_CITY = '__other__';

/**
 * A city name in the one form every city comparison uses: trimmed, accent-free,
 * lowercase and single-spaced, so `Karachi`, ` karachi ` and `Karāchi` are the same.
 */
function normalizedCity(city) {
  return String(city ?? '')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** The listed `{ city, province }` entry a typed or chosen city names, or null. */
export function listedCity(city) {
  const wanted = normalizedCity(city);
  if (!wanted) return null;
  return PK_CITIES.find((candidate) => normalizedCity(candidate.city) === wanted) ?? null;
}

/** The province a listed city belongs to, or null for a city the shop has not listed. */
export function provinceForCity(city) {
  return listedCity(city)?.province ?? null;
}

/**
 * The city the address form submitted -> the city the store should receive.
 *
 * The select sends a listed city name or `OTHER_CITY`; the "other" choice sends
 * the typed name in `city_other`. A plain typed city (the United Kingdom's own
 * field) still wins on its own.
 */
export function cityFromInput(input = {}) {
  const choice = String(input.city ?? '').trim();
  const typed = String(input.city_other ?? '').trim();
  if (choice === OTHER_CITY) return typed;
  return choice || typed;
}

/**
 * What the checkout asks for per country. A country the shop has no region for
 * is not offered by the form at all (the choices come from the store's regions).
 */
export function countryRule(countryCode) {
  const code = String(countryCode ?? '').toLowerCase();

  if (code === 'pk') {
    return {
      code,
      label: 'Pakistan',
      requiresProvince: true,
      requiresCity: true,
      requiresPostalCode: false,
      postalCodeLabel: 'Postal code (optional)',
      provinceLabel: 'Province',
      cityLabel: 'City',
    };
  }

  if (code === 'gb') {
    return {
      code,
      label: 'United Kingdom',
      requiresProvince: false,
      requiresCity: true,
      requiresPostalCode: true,
      postalCodeLabel: 'Postcode',
      provinceLabel: null,
      cityLabel: 'Town or city',
    };
  }

  return {
    code,
    label: code ? code.toUpperCase() : 'Country',
    requiresProvince: false,
    requiresCity: true,
    requiresPostalCode: false,
    postalCodeLabel: 'Postal code',
    provinceLabel: null,
    cityLabel: 'City',
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A contact email is required: the store refuses to complete a cart without one. */
export function validateCheckoutContact(input = {}) {
  const email = String(input.email ?? '').trim();
  const errors = {};
  if (!email) errors.email = 'Enter your email address so we can reach you about the order.';
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'That email address does not look right.';

  return { ok: Object.keys(errors).length === 0, errors, email: email.toLowerCase() };
}

function digitsOnly(value) {
  return String(value ?? '').replace(/\D/g, '');
}

/**
 * Validate and normalise one address.
 *
 * Returns `{ ok, errors, address }`; `address` is the payload the store API
 * accepts (`first_name`, `last_name`, `address_1`, ..., `country_code`), ready
 * to send as `shipping_address` and `billing_address`.
 */
export function validateCheckoutAddress(input = {}) {
  const countryCode = String(input.country_code ?? '').trim().toLowerCase();
  const rule = countryRule(countryCode);
  const errors = {};

  const first_name = String(input.first_name ?? '').trim();
  const last_name = String(input.last_name ?? '').trim();
  const phone = String(input.phone ?? '').trim();
  const address_1 = String(input.address_1 ?? '').trim();
  const address_2 = String(input.address_2 ?? '').trim();
  const enteredCity = cityFromInput(input);
  const typedProvince = String(input.province ?? '').trim().toUpperCase();
  // A listed city, however it was typed, is saved in its listed spelling with
  // its own province (Karachi is always Sindh); only a city the shop has not
  // listed keeps the name and province the buyer gave.
  const listed = countryCode === 'pk' ? listedCity(enteredCity) : null;
  const city = listed?.city ?? enteredCity;
  const province = listed?.province ?? typedProvince;
  const postal_code = String(input.postal_code ?? '').trim();

  if (!countryCode) errors.country_code = 'Choose a delivery country.';
  if (!first_name) errors.first_name = 'Enter the first name for the delivery.';
  if (!last_name) errors.last_name = 'Enter the last name for the delivery.';
  if (!phone) errors.phone = 'Enter a phone number the courier can call.';
  else if (digitsOnly(phone).length < 7) errors.phone = 'Enter a complete phone number.';
  if (!address_1) errors.address_1 = 'Enter the street address, house or flat number.';
  if (!city) errors.city = `${rule.cityLabel} is required.`;
  if (!countryCode) errors.country_code = 'Choose a delivery country.';

  if (rule.requiresProvince) {
    if (!province) errors.province = 'Choose a province.';
    else if (!PK_PROVINCES.some((entry) => entry.code === province)) {
      errors.province = 'Choose a province from the list.';
    }
  }

  if (rule.requiresPostalCode) {
    if (!postal_code) errors.postal_code = 'A postcode is required for a UK delivery.';
    else if (!/^[A-Za-z0-9][A-Za-z0-9 ]{2,10}$/.test(postal_code)) {
      errors.postal_code = 'That postcode does not look right.';
    }
  }

  const address = {
    first_name,
    last_name,
    phone,
    address_1,
    address_2: address_2 || undefined,
    city,
    province: rule.requiresProvince ? province : undefined,
    postal_code: postal_code || undefined,
    country_code: countryCode,
  };

  return { ok: Object.keys(errors).length === 0, errors, address, rule };
}
