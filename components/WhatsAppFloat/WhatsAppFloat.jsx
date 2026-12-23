'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { whatsappEnabled, whatsappUrl } from '@/lib/whatsapp';
import { LINE_OUT_MS, lineHasRoom, lineMayOpen } from '@/lib/whatsapp-line';
import { trackContact } from '@/lib/meta/client';
import styles from './WhatsAppFloat.module.css';

const WhatsAppIcon = () => (
  <svg className={styles.icon} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M16.004 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.257.59 4.462 1.712 6.406L3.2 28.8l6.564-1.681a12.74 12.74 0 0 0 6.237 1.628h.005c7.06 0 12.794-5.74 12.794-12.8 0-3.42-1.331-6.634-3.75-9.051a12.72 12.72 0 0 0-9.046-3.696zm0 23.386h-.004a10.6 10.6 0 0 1-5.41-1.482l-.388-.23-3.896.998 1.04-3.797-.253-.39a10.58 10.58 0 0 1-1.628-5.685c0-5.867 4.773-10.64 10.643-10.64 2.842 0 5.513 1.108 7.522 3.118a10.57 10.57 0 0 1 3.113 7.526c0 5.868-4.772 10.582-10.639 10.582zm5.834-7.943c-.32-.16-1.892-.933-2.185-1.04-.293-.107-.506-.16-.72.16-.213.32-.826 1.04-1.013 1.253-.186.213-.373.24-.693.08-.32-.16-1.35-.497-2.572-1.586-.95-.847-1.592-1.894-1.779-2.214-.186-.32-.02-.493.14-.652.144-.144.32-.374.48-.56.16-.187.213-.32.32-.534.107-.213.054-.4-.026-.56-.08-.16-.72-1.734-.986-2.374-.26-.623-.524-.539-.72-.549l-.613-.01c-.213 0-.56.08-.853.4-.293.32-1.119 1.093-1.119 2.667s1.145 3.094 1.305 3.307c.16.213 2.253 3.44 5.458 4.824.763.33 1.358.526 1.822.673.766.244 1.462.21 2.013.127.614-.092 1.892-.773 2.158-1.52.267-.746.267-1.386.187-1.52-.08-.133-.293-.213-.613-.373z" />
  </svg>
);

const GREETING = "Hello Sufiyana Threads! I'm browsing your store and have a question.";

/** One of these is picked at random for each visit. */
const LINES = ['Talk to our team', 'Talk to a brand ambassador'];

/* Session storage lasts as long as the browser tab, which is what one visit means here. */
const WORDING_KEY = 'sufiyana-whatsapp-wording';
const GREETED_KEY = 'sufiyana-whatsapp-greeted';

const CHECK_EVERY_MS = 200;

function visitWording() {
  try {
    const kept = window.sessionStorage.getItem(WORDING_KEY);
    if (kept !== null) return LINES[kept] ? Number(kept) : 0;
    const picked = Math.floor(Math.random() * LINES.length);
    window.sessionStorage.setItem(WORDING_KEY, String(picked));
    return picked;
  } catch {
    return 0;
  }
}

const wordingNeverChanges = () => () => {};

/** Blocked storage counts as greeted: without it the line would repeat on every page load. */
function visitGreeted() {
  try {
    return window.sessionStorage.getItem(GREETED_KEY) === '1';
  } catch {
    return true;
  }
}

/** False when the browser refuses the write, as it does when its storage is full. */
function rememberGreeted() {
  try {
    window.sessionStorage.setItem(GREETED_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

/** Real buttons, form fields, and links drawn as buttons: a fill or an outline, and no photo. */
function visibleButtons(label) {
  return [...document.querySelectorAll('button, input, select, textarea, a')]
    .filter((element) => {
      if (element === label) return false;
      if (element.tagName === 'A') {
        if (element.querySelector('img')) return false;
        const { backgroundColor, borderTopWidth } = getComputedStyle(element);
        if (backgroundColor === 'rgba(0, 0, 0, 0)' && borderTopWidth === '0px') return false;
      }
      // Add boxes stay in the page at zero opacity until their card is hovered. A browser
      // without checkVisibility counts them as visible, so the line waits instead of covering one.
      return element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true;
    })
    .map((element) => element.getBoundingClientRect());
}

function readPage(label) {
  return {
    pathname: window.location.pathname,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    tabHidden: document.hidden,
    // The bag, the phone menu and the filter sheet lock the body's scrolling while open.
    panelOpen:
      document.body.style.overflow === 'hidden' ||
      document.querySelector('[role="dialog"]:not([aria-hidden="true"]), [role="menu"]') !== null,
    // The wrapper keeps the strip's open position while the label itself is moved aside.
    line: label.parentElement.getBoundingClientRect(),
    findButtons: () => visibleButtons(label),
  };
}

/** Brings the line out once per visit, and back in after a moment or as soon as the page moves. */
function useVisitLine(labelRef) {
  const [out, setOut] = useState(false);

  useEffect(() => {
    if (!labelRef.current || visitGreeted()) return undefined;

    let inViewSince = performance.now();
    let stillSince = inViewSince;
    let outSince = null;

    const stop = () => {
      window.clearInterval(timer);
      window.removeEventListener('scroll', onScroll);
    };
    const putBack = () => {
      stop();
      setOut(false);
    };
    const onScroll = () => {
      if (outSince !== null) putBack();
      else stillSince = performance.now();
    };
    const check = () => {
      const now = performance.now();
      const page = readPage(labelRef.current);
      if (outSince !== null) {
        if (now - outSince >= LINE_OUT_MS || !lineHasRoom(page)) putBack();
        return;
      }
      if (page.tabHidden) inViewSince = now;
      if (!lineHasRoom(page)) stillSince = now;
      if (!lineMayOpen({ ...page, inViewFor: now - inViewSince, stillFor: now - stillSince })) return;
      if (!rememberGreeted()) {
        stop();
        return;
      }
      outSince = now;
      setOut(true);
    };

    const timer = window.setInterval(check, CHECK_EVERY_MS);
    window.addEventListener('scroll', onScroll, { passive: true });
    return stop;
  }, [labelRef]);

  return out;
}

/**
 * Floating WhatsApp label on the right edge of the screen. Renders only when
 * NEXT_PUBLIC_WHATSAPP_NUMBER is configured, so the deployed site controls the
 * number through configuration.
 */
export default function WhatsAppFloat() {
  const labelRef = useRef(null);
  const wording = useSyncExternalStore(wordingNeverChanges, visitWording, () => 0);
  const out = useVisitLine(labelRef);

  if (!whatsappEnabled) return null;

  return (
    <a
      ref={labelRef}
      href={whatsappUrl(GREETING)}
      target="_blank"
      rel="noopener noreferrer"
      className={out ? `${styles.label} ${styles.out}` : styles.label}
      aria-label="Chat with us on WhatsApp"
      onClick={() => trackContact('floating_whatsapp')}
    >
      <WhatsAppIcon />
      <span className={styles.line} aria-hidden="true">
        {LINES[wording]}
      </span>
    </a>
  );
}
