'use client';

import { useState } from 'react';
import { CONTACT_EMAIL } from '@/lib/site';
import { trackContact } from '@/lib/meta/client';
import styles from './Contact.module.css';

/**
 * Contact form. Like the live storefront, submitting opens the visitor's mail
 * client with a prefilled message — there is no server endpoint for contact
 * mail in this phase.
 */
export default function ContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    trackContact('contact_form');
    const subject = encodeURIComponent(`Website inquiry from ${name}`);
    const body = encodeURIComponent(`${message}\n\nFrom: ${name} (${email})`);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className={styles.field}>
        <span className={styles.label}>Name</span>
        <input
          type="text"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={styles.input}
          placeholder="Your name"
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Email</span>
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={styles.input}
          placeholder="you@example.com"
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Message</span>
        <textarea
          required
          rows={5}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          className={styles.textarea}
          placeholder="How can we help?"
        />
      </label>

      <button type="submit" className={styles.submitBtn}>
        Send Message
      </button>
    </form>
  );
}
