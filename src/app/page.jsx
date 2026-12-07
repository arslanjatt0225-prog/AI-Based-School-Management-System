'use client';

import { useEffect, useState } from 'react';
import App from '../App';
import { SchoolDataProvider } from '../context/SchoolDataContext';
import { ToastContainer } from '../components/ui/ToastContainer';
import { AppSplashScreen } from '../components/shared/AppSplashScreen';

export default function HomePage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <AppSplashScreen statusText="Starting portal..." />;
  }

  return (
    <SchoolDataProvider>
      <App />
      <ToastContainer />
    </SchoolDataProvider>
  );
}
