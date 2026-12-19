/**
 * Quick-add rules for product cards.
 *
 * The card sends the same cart Server Action as the product page. These helpers
 * only decide which variant the buyer chose and how the card reports the
 * store's answer; they never price anything or invent a variant.
 */

/**
 * Every size the product lists, in its own order, paired with the variant id
 * the store gave that size. A listed size with no variant stays in the list
 * with a null id so the card can disable it instead of sending a guess.
 */
export function cardSizeChoices(product) {
  const variants = Array.isArray(product?.sizeVariants) ? product.sizeVariants : [];
  const variantBySize = new Map();
  for (const variant of variants) {
    if (!variant || !variant.variantId || typeof variant.size !== 'string' || !variant.size) {
      continue;
    }
    if (!variantBySize.has(variant.size)) variantBySize.set(variant.size, variant.variantId);
  }

  const listed = Array.isArray(product?.sizes) ? product.sizes : [];
  const order = listed.length > 0 ? listed : [...variantBySize.keys()];
  const seen = new Set();
  const choices = [];

  for (const raw of order) {
    const size = typeof raw === 'string' ? raw : '';
    if (!size || seen.has(size)) continue;
    seen.add(size);
    choices.push({ size, variantId: variantBySize.get(size) ?? null });
  }

  for (const [size, variantId] of variantBySize) {
    if (seen.has(size)) continue;
    choices.push({ size, variantId });
  }

  return choices;
}

/** A one-size piece preselects its only size; a multi-size piece waits for a choice. */
export function initialCardSize(product, choices = cardSizeChoices(product)) {
  if (choices.length !== 1 || !choices[0].variantId) return null;
  return choices[0].size;
}

export function variantIdForCardSize(choices, selectedSize) {
  if (!selectedSize) return null;
  const match = choices.find((choice) => choice.size === selectedSize);
  return match?.variantId ?? null;
}

/**
 * The card button's label and whether it can be pressed. A product with sizes
 * but none chosen keeps the Add to cart button pressable so pressing it opens
 * the size choice; there is nothing to press when the store has no variant for
 * any listed size.
 */
export function cardAddButtonState({
  product,
  choices = [],
  selectedSize = null,
  status = 'idle',
} = {}) {
  if (product?.soldOut) return { label: 'Sold out', disabled: true };
  if (status === 'adding') return { label: 'Adding…', disabled: true };
  if (!choices.some((choice) => choice.variantId)) {
    return { label: 'Unavailable', disabled: true };
  }
  if (selectedSize && !variantIdForCardSize(choices, selectedSize)) {
    return { label: 'Unavailable', disabled: true };
  }
  return { label: 'Add to cart', disabled: false };
}

/**
 * Add one piece to the bag through the injected Server Action and open the bag
 * only when the action reported success. Every result is a plain status the
 * card can show; a thrown request becomes a visible error, never a success.
 */
export async function addCardItemToCart({ variantId, addItem, openCart } = {}) {
  if (!variantId) {
    return {
      ok: false,
      status: 'idle',
      message: 'Choose a size before adding to the bag.',
    };
  }
  if (typeof addItem !== 'function') {
    return {
      ok: false,
      status: 'error',
      message: 'We could not add that piece to your bag just now.',
    };
  }

  try {
    const result = await addItem({ variantId, quantity: 1 });
    if (!result?.ok) {
      return {
        ok: false,
        status: 'error',
        message: result?.error || 'We could not add that piece to your bag just now.',
      };
    }
    openCart?.();
    return { ok: true, status: 'added', message: 'Added to your bag.' };
  } catch (error) {
    return {
      ok: false,
      status: 'error',
      message:
        (error && typeof error.message === 'string' && error.message.trim()) ||
        'We could not add that piece to your bag just now.',
    };
  }
}
