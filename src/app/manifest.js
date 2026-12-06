export default function manifest() {
  return {
    id: '/',
    name: 'SchoolPro — Al Miftah Academy',
    short_name: 'Al Miftah',
    description:
      'Multi-tenant school management and examination SaaS platform with attendance, fee ledgers, curriculum mapping, and student profiles.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'portrait-primary',
    background_color: '#F3F6FC',
    theme_color: '#1E1B4B',
    lang: 'en',
    dir: 'ltr',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Dashboard',
        short_name: 'Dashboard',
        description: 'Open main school overview dashboard',
        url: '/?nav=overview',
        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Students Directory',
        short_name: 'Students',
        description: 'View and manage enrolled students',
        url: '/?nav=students',
        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Daily Attendance',
        short_name: 'Attendance',
        description: 'Mark and review daily class attendance',
        url: '/?nav=attendance',
        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Fee Management',
        short_name: 'Fees',
        description: 'Manage challans and fee collections',
        url: '/?nav=fees',
        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
    categories: ['education', 'productivity'],
  };
}
