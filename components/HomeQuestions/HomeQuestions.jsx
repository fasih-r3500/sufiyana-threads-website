'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CONTACT_EMAIL, CONTACT_PHONE, QUESTIONS_ID } from '@/lib/site';
import styles from './HomeQuestions.module.css';

/**
 * Answers come from the shop's own pages: checkout payment rules (cash on
 * delivery in Karachi only, bank transfers confirmed before charging), delivery
 * quoted on request outside Pakistan with the countries the shop ships to, the
 * size guide on product pages (the shop can leave it off a piece), the
 * made-to-order note, the sold-out note and the contact details.
 */
const QUESTIONS = [
  {
    question: 'Can I pay cash on delivery?',
    answer: 'Yes, for addresses in Karachi.',
  },
  {
    question: 'How can I pay for my order?',
    answer:
      'Pay by bank transfer, or cash on delivery for addresses in Karachi. Bank transfers are confirmed with you on WhatsApp before anything is charged.',
  },
  {
    question: 'Do you deliver outside Pakistan?',
    answer:
      'We deliver across Pakistan and to the UK, USA, Canada, Qatar, UAE and more. Delivery outside Pakistan is quoted on request; message us on WhatsApp and we will confirm the courier rate with you.',
  },
  {
    question: 'How do I find my size?',
    answer:
      'Each product page shows the available sizes. Where a piece has a size guide, its garment measurements are in inches. If you are between sizes, message us on WhatsApp and we will help.',
  },
  {
    question: 'Can I order a custom piece?',
    answer:
      'Yes. Some pieces can be made to order in 2 to 3 weeks. Message us on WhatsApp to discuss a custom piece.',
  },
  {
    question: 'What if the piece I want is sold out?',
    answer:
      'A sold-out piece can sometimes be remade. Message us on WhatsApp and we will tell you if it can be made for you.',
  },
  {
    question: 'How can I get in touch?',
    answer: `Message us on WhatsApp, email ${CONTACT_EMAIL} or call ${CONTACT_PHONE}. You can also send a note from our Contact page.`,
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
 * Home Questions: questions with answers from the shop's own pages, one open
 * at a time, beside the help line to the team. Answers open and close through
 * a grid-row transition instead of popping in, and collapsed answers stay out
 * of the accessibility tree.
 */
export default function HomeQuestions({ whatsappHref = null }) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id={QUESTIONS_ID} className={styles.band} aria-labelledby="questions-heading">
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
                    <span className={`${styles.icon} ${open ? styles.iconOpen : ''}`}>
                      <span className={styles.iconPlus}>
                        <PlusIcon />
                      </span>
                      <span className={styles.iconMinus}>
                        <MinusIcon />
                      </span>
                    </span>
                  </button>
                  <div
                    id={answerId}
                    role="region"
                    aria-labelledby={questionId}
                    aria-hidden={!open}
                    className={`${styles.answer} ${open ? styles.answerOpen : ''}`}
                  >
                    <div className={styles.answerInner}>
                      <p>{item.answer}</p>
                    </div>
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
