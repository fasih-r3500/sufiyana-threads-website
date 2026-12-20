'use client';

import { useEffect, useState } from 'react';
import { whatsappEnabled, whatsappUrl } from '@/lib/whatsapp';
import { trackContact } from '@/lib/meta/client';
import styles from './WhatsAppFloat.module.css';

const WhatsAppIcon = () => (
  <svg className={styles.icon} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M16.004 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.257.59 4.462 1.712 6.406L3.2 28.8l6.564-1.681a12.74 12.74 0 0 0 6.237 1.628h.005c7.06 0 12.794-5.74 12.794-12.8 0-3.42-1.331-6.634-3.75-9.051a12.72 12.72 0 0 0-9.046-3.696zm0 23.386h-.004a10.6 10.6 0 0 1-5.41-1.482l-.388-.23-3.896.998 1.04-3.797-.253-.39a10.58 10.58 0 0 1-1.628-5.685c0-5.867 4.773-10.64 10.643-10.64 2.842 0 5.513 1.108 7.522 3.118a10.57 10.57 0 0 1 3.113 7.526c0 5.868-4.772 10.582-10.639 10.582zm5.834-7.943c-.32-.16-1.892-.933-2.185-1.04-.293-.107-.506-.16-.72.16-.213.32-.826 1.04-1.013 1.253-.186.213-.373.24-.693.08-.32-.16-1.35-.497-2.572-1.586-.95-.847-1.592-1.894-1.779-2.214-.186-.32-.02-.493.14-.652.144-.144.32-.374.48-.56.16-.187.213-.32.32-.534.107-.213.054-.4-.026-.56-.08-.16-.72-1.734-.986-2.374-.26-.623-.524-.539-.72-.549l-.613-.01c-.213 0-.56.08-.853.4-.293.32-1.119 1.093-1.119 2.667s1.145 3.094 1.305 3.307c.16.213 2.253 3.44 5.458 4.824.763.33 1.358.526 1.822.673.766.244 1.462.21 2.013.127.614-.092 1.892-.773 2.158-1.52.267-.746.267-1.386.187-1.52-.08-.133-.293-.213-.613-.373z" />
  </svg>
);

const GREETING = "Hello Sufiyana Threads! I'm browsing your store and have a question.";

/** The live button alternates its prompt every 4.5s (and holds still for reduced motion). */
const PROMPTS = ['Talk to our team', 'Talk to a brand ambassador'];
const PROMPT_INTERVAL_MS = 4500;

/**
 * Floating WhatsApp button. Renders only when NEXT_PUBLIC_WHATSAPP_NUMBER is
 * configured, so the deployed site controls the number through configuration.
 */
export default function WhatsAppFloat() {
  const [promptIndex, setPromptIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(
      () => setPromptIndex((index) => (index + 1) % PROMPTS.length),
      PROMPT_INTERVAL_MS,
    );
    return () => window.clearInterval(timer);
  }, []);

  if (!whatsappEnabled) return null;

  return (
    <a
      href={whatsappUrl(GREETING)}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.float}
      aria-label="Chat with us on WhatsApp"
      title="Chat with us on WhatsApp"
      onClick={() => trackContact('floating_whatsapp')}
    >
      <span className={styles.prompt} aria-hidden="true">
        {PROMPTS[promptIndex]}
      </span>
      <span className={styles.circle}>
        <WhatsAppIcon />
      </span>
    </a>
  );
}
