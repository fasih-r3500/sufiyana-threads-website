import Header from '@/components/Header/Header';
import Footer from '@/components/Footer/Footer';
import WhatsAppFloat from '@/components/WhatsAppFloat/WhatsAppFloat';
import MarketingConsent from '@/components/MarketingConsent/MarketingConsent';
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL, SOCIAL_HANDLE } from '@/lib/site';
import floating from '@/components/FloatingUI/FloatingUI.module.css';
import './globals.css';
import './fonts.css';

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
      <body>
        <Header />
        {children}
        <Footer />
        <div className={floating.consent}>
          <MarketingConsent />
        </div>
        <div className={floating.whatsapp} data-whatsapp-float>
          <WhatsAppFloat />
        </div>
      </body>
    </html>
  );
}
