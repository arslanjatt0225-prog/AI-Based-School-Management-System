import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { SchoolDataProvider } from './context/SchoolDataContext';
import { ToastContainer } from './components/ui/ToastContainer';

createRoot(document.getElementById('root')!).render(
  <SchoolDataProvider>
    <App />
    <ToastContainer />
  </SchoolDataProvider>
);
