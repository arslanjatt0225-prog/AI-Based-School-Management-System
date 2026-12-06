'use client';

import { useEffect, useState } from 'react';
import App from '../App';
import { SchoolDataProvider } from '../context/SchoolDataContext';
import { ToastContainer } from '../components/ui/ToastContainer';

export default function HomePage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#F3F6FC] dark:bg-[#0D1021] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#4F46E5] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <SchoolDataProvider>
      <App />
      <ToastContainer />
    </SchoolDataProvider>
  );
}
