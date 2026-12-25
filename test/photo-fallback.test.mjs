/**
 * Intent: a page never shows a broken photo when its ready-made sizes cannot be loaded; it shows
 * the original instead (README, "Load speed"). Found broken on 25 December 2026: with the sizes
 * answering 502, first-screen photos stayed broken because they failed before React was listening.
 */

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

/** The few page parts React touches to mount one photo. Node's own EventTarget carries the events. */
class PageElement extends EventTarget {
  constructor(name, page, state) {
    super();
    Object.assign(this, {
      nodeType: 1,
      nodeName: name.toUpperCase(),
      tagName: name.toUpperCase(),
      namespaceURI: 'http://www.w3.org/1999/xhtml',
      ownerDocument: page,
      childNodes: [],
      attributes: {},
      style: {},
      ...state,
    });
  }
  appendChild(child) {
    this.childNodes.push(child);
  }
  removeChild(child) {
    this.childNodes.splice(this.childNodes.indexOf(child), 1);
  }
  setAttribute(name, value) {
    this.attributes[name.toLowerCase()] = String(value);
  }
  removeAttribute(name) {
    delete this.attributes[name.toLowerCase()];
  }
}

let photoState = {};
const page = new PageElement('#document', null, { nodeType: 9 });
page.createElement = (name) => new PageElement(name, page, name === 'img' ? photoState : {});
Object.assign(globalThis, {
  window: globalThis,
  document: page,
  HTMLIFrameElement: class {},
  IS_REACT_ACT_ENVIRONMENT: true,
});

const { act, createElement } = await import('react');
const { createRoot } = await import('react-dom/client');
const { default: ResponsiveImage } = await import(
  '../components/ResponsiveImage/ResponsiveImage.js'
);

const PHOTO = 'https://media.sufiyanathreads.com/site-hero-1-computer-01MAN8YXY8SBCW9CPXDF280XH3.jpg';
const PHONE_CROP = 'https://media.sufiyanathreads.com/site-hero-1-phone-01MAN8X7RE0TJPQM7DZHA97416.jpg';

/** Mounts the first hero photo as the browser has it at that moment. */
async function mount(state) {
  photoState = state;
  const box = new PageElement('div', page);
  const photo = createElement(ResponsiveImage, {
    src: PHOTO,
    sizes: '100vw',
    artSources: [{ src: PHONE_CROP, media: '(max-width: 640px)', sizes: '100vw' }],
    defaultMedia: '(min-width: 641px)',
  });
  await act(() => createRoot(box).render(photo));
  const parts = (tag) => box.childNodes[0].childNodes.filter((child) => child.tagName === tag);
  return {
    fail: () => act(() => parts('IMG')[0].dispatchEvent(new Event('error'))),
    asks: () => ({
      sources: parts('SOURCE').length,
      images: parts('IMG').map(({ attributes }) => ({ original: attributes.src, sizes: 'srcset' in attributes })),
    }),
  };
}

// AVIF and WebP for the phone crop, and AVIF for the computer photo, whose WebP is on the img.
const READY_MADE_SIZES = { sources: 3, images: [{ original: PHOTO, sizes: true }] };
const ORIGINAL_ONLY = { sources: 0, images: [{ original: PHOTO, sizes: false }] };

describe('a photo whose ready-made sizes cannot be loaded', () => {
  test('shows the original when it failed before React was listening', async () => {
    const { asks } = await mount({ complete: true, naturalWidth: 0 });
    assert.deepEqual(asks(), ORIGINAL_ONLY);
  });

  test('shows the original when it fails later', async () => {
    const { fail, asks } = await mount({ complete: false, naturalWidth: 0 });
    assert.deepEqual(asks(), READY_MADE_SIZES, 'a photo still loading keeps its sizes');
    await fail();
    assert.deepEqual(asks(), ORIGINAL_ONLY);
  });

  test('keeps the ready-made sizes when it had already loaded', async () => {
    const { asks } = await mount({ complete: true, naturalWidth: 800 });
    assert.deepEqual(asks(), READY_MADE_SIZES);
  });
});
