import Header from '@/components/Header/Header';
import Footer from '@/components/Footer/Footer';
import WhatsAppFloat from '@/components/WhatsAppFloat/WhatsAppFloat';
import MarketingConsent from '@/components/MarketingConsent/MarketingConsent';
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL, SOCIAL_HANDLE } from '@/lib/site';
import floating from '@/components/FloatingUI/FloatingUI.module.css';
import './globals.css';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | Pakistani Clothing & Suits`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  openGraph: {
    title: `${SITE_NAME} | Pakistani Clothing & Suits`,
    description: SITE_DESCRIPTION,
    type: 'website',
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [{ url: DEFAULT_OG_IMAGE }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} | Pakistani Clothing & Suits`,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
    site: SOCIAL_HANDLE,
  },
  icons: {
    icon: [
      { url: '/favicon.png', type: 'image/png' },
      { url: '/favicon.ico', rel: 'icon', type: 'image/x-icon' },
    ],
    apple: '/favicon.png',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        {/* Same families and weights the live storefront loads. Kept as a stylesheet
            link (not next/font) so the rendered typography matches the live site
            exactly and the build needs no font download step. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* The root layout wraps every route, so the Pages Router rule does not apply. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&family=Manrope:wght@400;500;600;700;800&family=Poppins:wght@300;400;500;600;700&family=Parisienne&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Header />
        {children}
        <Footer />
        <div className={floating.container}>
          <MarketingConsent />
          <WhatsAppFloat />
        </div>
      </body>
    </html>
  );
}
