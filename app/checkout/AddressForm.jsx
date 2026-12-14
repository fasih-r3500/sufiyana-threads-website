'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveAddressAction } from '@/lib/checkout/actions';
import {
  OTHER_CITY,
  PK_CITIES,
  PK_PROVINCES,
  countryRule,
  provinceForCity,
} from '@/lib/checkout/address';
import styles from './Checkout.module.css';

function FieldError({ error }) {
  if (!error) return null;
  return <p className={styles.fieldError}>{error}</p>;
}

/**
 * Contact email and delivery address.
 *
 * The country list is the store's own regions. Pakistan asks for a city from a
 * fixed list — Karachi first, then the cities the shop sells to, plus "another
 * city". The province follows the city (Karachi is Sindh), so the store's
 * Karachi zone is matched on `SD` + `Karachi` without the buyer having to pick
 * the province correctly. The United Kingdom asks for a postcode. The rules live
 * in `lib/checkout/address.js` and are enforced again on the server before the
 * cart is updated.
 */
export default function AddressForm({ countries = [], address = null, email = '', hasAddress }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(saveAddressAction, {});

  const initialCountry = String(address?.country_code ?? countries[0]?.code ?? 'pk').toLowerCase();
  const savedCity = String(address?.city ?? '');
  // A saved Pakistani city the list does not know (typed before the list existed)
  // opens the "another city" field with the saved name, rather than being lost.
  const savedListedProvince = initialCountry === 'pk' ? provinceForCity(savedCity) : null;
  const savedUnlistedCity = Boolean(savedCity) && initialCountry === 'pk' && !savedListedProvince;
  const [country, setCountry] = useState(initialCountry);
  const [province, setProvince] = useState(
    savedListedProvince ?? String(address?.province ?? '').toUpperCase(),
  );
  const [city, setCity] = useState(savedUnlistedCity ? OTHER_CITY : savedCity);
  const [cityOther, setCityOther] = useState(savedUnlistedCity ? savedCity : '');

  const rule = countryRule(country);
  const fieldErrors = state?.fieldErrors ?? {};
  const listingAnotherCity = city === OTHER_CITY;

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  const summaryAddress = address
    ? [
        [address.first_name, address.last_name].filter(Boolean).join(' '),
        address.address_1,
        address.address_2,
        [address.city, address.province, address.postal_code].filter(Boolean).join(', '),
        address.country_code ? countryRule(address.country_code).label : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <details className={styles.addressBlock} open={!hasAddress}>
      <summary>
        <span>
          {hasAddress ? summaryAddress : 'Add your contact and delivery address'}
          {email ? <span className={styles.savedAddress}>Confirmation to {email}</span> : null}
        </span>
      </summary>

      <form action={formAction} className={styles.form} noValidate>
        {state?.error ? (
          <p className={styles.alert} role="alert">
            {state.error}
          </p>
        ) : null}

        <div className={styles.fieldGrid}>
          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="checkout-email">
              Email for the order confirmation
            </label>
            <input
              id="checkout-email"
              className={styles.input}
              type="email"
              name="email"
              autoComplete="email"
              defaultValue={email}
              aria-invalid={Boolean(fieldErrors.email)}
              required
            />
            <FieldError error={fieldErrors.email} />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="checkout-first-name">
              First name
            </label>
            <input
              id="checkout-first-name"
              className={styles.input}
              name="first_name"
              autoComplete="given-name"
              defaultValue={address?.first_name ?? ''}
              aria-invalid={Boolean(fieldErrors.first_name)}
              required
            />
            <FieldError error={fieldErrors.first_name} />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="checkout-last-name">
              Last name
            </label>
            <input
              id="checkout-last-name"
              className={styles.input}
              name="last_name"
              autoComplete="family-name"
              defaultValue={address?.last_name ?? ''}
              aria-invalid={Boolean(fieldErrors.last_name)}
              required
            />
            <FieldError error={fieldErrors.last_name} />
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="checkout-phone">
              Phone number
            </label>
            <input
              id="checkout-phone"
              className={styles.input}
              type="tel"
              name="phone"
              autoComplete="tel"
              defaultValue={address?.phone ?? ''}
              aria-invalid={Boolean(fieldErrors.phone)}
              required
            />
            <FieldError error={fieldErrors.phone} />
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="checkout-address-1">
              Street address
            </label>
            <input
              id="checkout-address-1"
              className={styles.input}
              name="address_1"
              autoComplete="address-line1"
              placeholder="House or flat number, street, area"
              defaultValue={address?.address_1 ?? ''}
              aria-invalid={Boolean(fieldErrors.address_1)}
              required
            />
            <FieldError error={fieldErrors.address_1} />
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="checkout-address-2">
              Address line 2 <span aria-hidden="true">(optional)</span>
            </label>
            <input
              id="checkout-address-2"
              className={styles.input}
              name="address_2"
              autoComplete="address-line2"
              defaultValue={address?.address_2 ?? ''}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="checkout-country">
              Country
            </label>
            <select
              id="checkout-country"
              className={styles.select}
              name="country_code"
              value={country}
              onChange={(event) => {
                setCountry(event.target.value);
                setProvince('');
                setCity('');
                setCityOther('');
              }}
              aria-invalid={Boolean(fieldErrors.country_code)}
              required
            >
              {countries.map((entry) => (
                <option key={entry.code} value={entry.code}>
                  {entry.name}
                </option>
              ))}
            </select>
            <FieldError error={fieldErrors.country_code} />
          </div>

          {rule.requiresProvince ? (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="checkout-city">
                {rule.cityLabel}
              </label>
              <select
                id="checkout-city"
                className={styles.select}
                name="city"
                value={city}
                onChange={(event) => {
                  const chosen = event.target.value;
                  setCity(chosen);
                  const listedProvince = provinceForCity(chosen);
                  if (listedProvince) setProvince(listedProvince);
                }}
                aria-invalid={Boolean(fieldErrors.city)}
                required
              >
                <option value="">Choose a city</option>
                {PK_CITIES.map((entry) => (
                  <option key={entry.city} value={entry.city}>
                    {entry.city}
                  </option>
                ))}
                <option value={OTHER_CITY}>Another city in Pakistan</option>
              </select>
              <FieldError error={fieldErrors.city} />
            </div>
          ) : (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="checkout-city">
                {rule.cityLabel}
              </label>
              <input
                id="checkout-city"
                className={styles.input}
                name="city"
                autoComplete="address-level2"
                defaultValue={initialCountry === country ? address?.city ?? '' : ''}
                aria-invalid={Boolean(fieldErrors.city)}
                required
              />
              <FieldError error={fieldErrors.city} />
            </div>
          )}

          {rule.requiresProvince && listingAnotherCity ? (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="checkout-city-other">
                City
              </label>
              <input
                id="checkout-city-other"
                className={styles.input}
                name="city_other"
                autoComplete="address-level2"
                value={cityOther}
                onChange={(event) => setCityOther(event.target.value)}
                aria-invalid={Boolean(fieldErrors.city)}
                required
              />
              <FieldError error={fieldErrors.city} />
            </div>
          ) : null}

          {rule.requiresProvince ? (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="checkout-province">
                {rule.provinceLabel}
              </label>
              <select
                id="checkout-province"
                className={styles.select}
                name="province"
                value={province}
                onChange={(event) => setProvince(event.target.value)}
                disabled={!listingAnotherCity}
                aria-invalid={Boolean(fieldErrors.province)}
                required={listingAnotherCity}
              >
                <option value="">Choose a province</option>
                {PK_PROVINCES.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {entry.name}
                  </option>
                ))}
              </select>
              {listingAnotherCity ? null : (
                <input type="hidden" name="province" value={province} />
              )}
              <FieldError error={fieldErrors.province} />
            </div>
          ) : null}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="checkout-postcode">
              {rule.postalCodeLabel}
            </label>
            <input
              id="checkout-postcode"
              className={styles.input}
              name="postal_code"
              autoComplete="postal-code"
              defaultValue={address?.postal_code ?? ''}
              aria-invalid={Boolean(fieldErrors.postal_code)}
              required={rule.requiresPostalCode}
            />
            <FieldError error={fieldErrors.postal_code} />
          </div>
        </div>

        <button type="submit" className={styles.submit} disabled={pending}>
          {pending ? 'Saving…' : hasAddress ? 'Update address' : 'Save and see delivery options'}
        </button>
      </form>
    </details>
  );
}
