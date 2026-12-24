import Link from 'next/link';
import Image from 'next/image';
import Reveal from '@/components/Reveal/Reveal';
import { TWITTER_CARD } from '@/lib/site';
import { getSharePicture, getSiteImages } from '@/lib/site-images-request';
import AboutAmbience from './AboutAmbience';
import styles from './About.module.css';

// Only the staff-chosen pictures change here without a deploy.
export const revalidate = 60;

export async function generateMetadata() {
  const picture = await getSharePicture();

  return {
    title: 'Our Story',
    description:
      'The hands behind every thread: how Sufiyana Threads began with one woman’s embroidery and became a place for Pakistani artisans to work from home.',
    alternates: { canonical: '/about' },
    openGraph: {
      title: 'Our Story | Sufiyana Threads',
      description:
        'The hands behind every thread: how Sufiyana Threads began with one woman’s embroidery and became a place for Pakistani artisans to work from home.',
      url: '/about',
      images: [picture],
    },
    twitter: { ...TWITTER_CARD, images: [picture] },
  };
}

const ArrowDown = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 5v14" />
    <path d="m19 12-7 7-7-7" />
  </svg>
);

const CHAPTERS = [
  {
    id: 'chapter-01',
    number: '01',
    label: 'A call from home',
    title: 'She did not ask for charity.',
    urdu: 'Ek 22 saal ki larki thi. Do choti bachiyan… aur uske shohar ka achanak inteqal ho gaya tha.',
    english:
      'From a small village in Muzaffargarh came the story of a young widow in iddat (mourning) whose world had changed overnight.',
    offset: false,
    emphasis: false,
  },
  {
    id: 'chapter-02',
    number: '02',
    label: 'Her words stayed with us',
    title: '“Mujhe kaam chahiye.”',
    urdu: 'Mujhe khairaat nahi chahiye. Mujhe kaam chahiye.',
    english:
      'She could not leave her home, but her hands carried a skill passed through generations: intricate embroidery, made stitch by stitch.',
    offset: true,
    emphasis: true,
  },
  {
    id: 'chapter-03',
    number: '03',
    label: 'One question changed everything',
    title: '“Aap jaisi aur kitni auratein hain?”',
    urdu: 'Usne kaha: “Bohat si.”',
    english:
      'It was never only one woman’s story. There were many—skilled, determined, and waiting for their craft to be seen.',
    offset: false,
    emphasis: false,
  },
  {
    id: 'chapter-04',
    number: '04',
    label: 'A name for their craft',
    title: 'That is where Sufiyana began.',
    urdu: 'Hum unke hunar ko unki pehchaan banana chahte the.',
    english:
      'Not temporary help, but dignified work. A brand built so that the hands behind every piece could create from home and be valued for what they know.',
    offset: true,
    emphasis: false,
  },
];

const CRAFT_PROMISES = [
  {
    number: '01',
    title: 'Genuinely hand-embroidered',
    copy: 'We do not mix handwork with printed imitation. Every motif is guided by patient, practiced hands.',
  },
  {
    number: '02',
    title: 'Fabric chosen with care',
    copy: 'Our articles begin with carefully selected fabrics from all over Pakistan, chosen to honour the time invested in every stitch.',
  },
  {
    number: '03',
    title: 'Made to be worn and loved',
    copy: 'Thoughtful quality and accessible pricing bring living Pakistani craft into everyday wardrobes.',
  },
];

export default async function AboutPage() {
  const { images } = await getSiteImages();

  return (
    <main className={styles.page}>
      <AboutAmbience
        photo={images.about?.photo}
        className={styles.visual}
        videoClassName={styles.video}
        veilClassName={styles.videoVeil}
        grainClassName={styles.grain}
        controlClassName={styles.ambienceControl}
      />

      <article className={styles.story}>
        <section className={styles.hero} aria-labelledby="about-title">
          <Reveal className={styles.heroReveal}>
            <p className={styles.kicker}>The hands behind every thread</p>
            <h1 id="about-title" className={styles.heroTitle}>
              Our
              <span>Story</span>
            </h1>
            <p className={styles.heroLead}>
              Sufiyana is not only about what you wear. It is about whose hands made it—and what
              becomes possible when her skill is given a place to belong.
            </p>
            <div className={styles.scrollCue} aria-hidden="true">
              <span>Begin the story</span>
              <ArrowDown />
            </div>
          </Reveal>
        </section>

        {CHAPTERS.map((chapter) => (
          <section
            key={chapter.id}
            className={`${styles.chapter} ${chapter.offset ? styles.chapterOffset : ''}`}
            aria-labelledby={chapter.id}
          >
            <Reveal className={styles.chapterReveal}>
              <div
                className={`${styles.chapterCard} ${chapter.emphasis ? styles.emphasisCard : ''}`}
              >
                <div className={styles.chapterMeta}>
                  <span>{chapter.number}</span>
                  <span>{chapter.label}</span>
                </div>
                <h2 id={chapter.id} className={styles.chapterTitle}>
                  {chapter.title}
                </h2>
                <blockquote className={styles.urdu}>{chapter.urdu}</blockquote>
                <p className={styles.english}>{chapter.english}</p>
              </div>
            </Reveal>
          </section>
        ))}

        <section className={styles.craft} aria-labelledby="craft-title">
          <Reveal className={styles.craftReveal}>
            <div className={styles.craftIntro}>
              <p className={styles.kicker}>The promise in every piece</p>
              <h2 id="craft-title">Har stitch, har detail… sab kuch haath se.</h2>
            </div>
            <div className={styles.craftGrid}>
              {CRAFT_PROMISES.map((promise) => (
                <div key={promise.number}>
                  <span>{promise.number}</span>
                  <h3>{promise.title}</h3>
                  <p>{promise.copy}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        <section className={styles.founder} aria-labelledby="founder-title">
          <Reveal className={styles.founderReveal}>
            <p className={styles.kicker}>A note from the founder</p>
            <h2 id="founder-title">Pakistan was always close to my heart.</h2>
            <p className={styles.founderQuote}>
              “Main doosri women ko empower karna chahti thi… lekin Sufiyana ne mujhe bhi apne andar
              kuch naya discover karne ka mauqa diya.”
            </p>
            <p>
              I began this journey hoping to help other women build an identity through their
              talent. Somewhere along the way, this brand gave me a new identity too.
            </p>
          </Reveal>
        </section>

        <section className={styles.finale} aria-labelledby="finale-title">
          <Reveal className={styles.finaleReveal}>
            <Image
              src="/logo-transparent.png"
              alt="Sufiyana Threads"
              width={180}
              height={51}
              className={styles.logo}
            />
            <p className={styles.kicker}>The story continues</p>
            <h2 id="finale-title">
              Har article ke peeche
              <span>kisi aurat ke haath hain.</span>
            </h2>
            <p className={styles.finaleCopy}>
              Kisi ka hunar hai. Kisi ke ghar ki umeed hai. Aur kahin na kahin, yeh meri bhi kahani
              hai.
            </p>
            <p className={styles.signature}>Sirf ek brand nahi. Ek kahani hai.</p>
            <div className={styles.actions}>
              <Link
                href="/AC26"
                className={styles.primaryAction}
                data-testid="link-about-summer-collection"
              >
                Explore the collection
              </Link>
              <Link href="/shop" className={styles.secondaryAction} data-testid="link-about-shop">
                Meet the pieces
              </Link>
            </div>
          </Reveal>
        </section>
      </article>
    </main>
  );
}
