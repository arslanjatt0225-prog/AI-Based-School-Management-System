import '../index.css';

export const metadata = {
  title: 'SchoolPro - AI School Management & Examination SaaS',
  description:
    'Multi-tenant AI-powered school management and examination SaaS platform with curriculum mapping, textbook ingestion, question bank, blueprint assembly, item analysis, attendance, and fee management.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
      { url: '/logo/schoolpro-logo.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'SchoolPro - AI School Management & Examination SaaS',
    description:
      'Multi-tenant AI-powered school management and examination SaaS platform with curriculum mapping, textbook ingestion, question bank, blueprint assembly, item analysis, attendance, and fee management.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Al Miftah',
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'application-name': 'Al Miftah',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1E1B4B',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Playfair+Display:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="bg-[#F5F6FA] dark:bg-[#0F0E1A] text-[#1E1B2E] dark:text-[#F3F4F6] antialiased font-['Plus_Jakarta_Sans',sans-serif]"
      >
        {children}
      </body>
    </html>
  );
}
