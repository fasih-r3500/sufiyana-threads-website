'use client';

import { useState } from 'react';
import Link from 'next/link';
import styles from './HomeQuestions.module.css';

/**
 * Answers come from the shop's own pages: checkout payment rules (cash on
 * delivery in Karachi only, UK delivery quoted on request), the size chart on
 * every product page, and the made-to-order note on product pages.
 */
const QUESTIONS = [
  {
    question: 'Can I pay cash on delivery?',
    answer: 'Yes, for addresses in Karachi.',
  },
  {
    question: 'Do you deliver outside Pakistan?',
    answer:
      'We deliver across Pakistan and to the UK. UK delivery is quoted on request; message us on WhatsApp and we will confirm the courier rate with you.',
  },
  {
    question: 'How do I find my size?',
    answer:
      'Each product page has a size chart with garment measurements in inches. If you are between sizes, message us on WhatsApp and we will help.',
  },
  {
    question: 'Can I order a custom piece?',
    answer:
      'Yes. Some pieces can be made to order in 2 to 3 weeks. Message us on WhatsApp to discuss a custom piece.',
  },
];

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const MinusIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
    <path d="M5 12h14" />
  </svg>
);

/**
 * Home Questions: four questions with answers from the shop's own pages,
 * one open at a time, beside the help line to the team.
 */
export default function HomeQuestions({ whatsappHref = null }) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section className={styles.band} aria-labelledby="questions-heading">
      <div className={styles.inner}>
        <div className={styles.layout}>
          <div>
            <h2 id="questions-heading" className={styles.heading}>
              Questions
            </h2>
            <p className={styles.lead}>
              Not here?{' '}
              {whatsappHref ? (
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                  Message us on WhatsApp
                </a>
              ) : (
                <Link href="/contact" prefetch={false}>
                  Get in touch
                </Link>
              )}
              .
            </p>
          </div>

          <ul className={styles.list}>
            {QUESTIONS.map((item, index) => {
              const open = openIndex === index;
              const answerId = `home-question-answer-${index}`;
              const questionId = `home-question-${index}`;
              return (
                <li key={item.question} className={styles.item}>
                  <button
                    type="button"
                    id={questionId}
                    className={styles.question}
                    aria-expanded={open}
                    aria-controls={answerId}
                    onClick={() => setOpenIndex(open ? -1 : index)}
                  >
                    <span>{item.question}</span>
                    {open ? <MinusIcon /> : <PlusIcon />}
                  </button>
                  <div
                    id={answerId}
                    role="region"
                    aria-labelledby={questionId}
                    className={styles.answer}
                    hidden={!open}
                  >
                    <p>{item.answer}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
