import React from 'react';
import ReactDOM from 'react-dom/client';
import { LanguageProvider } from './context/LanguageContext';
import { SiteStoreProvider } from './context/SiteStoreContext';
import App from './App';
import './styles/theme.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LanguageProvider>
      <SiteStoreProvider>
        <App />
      </SiteStoreProvider>
    </LanguageProvider>
  </React.StrictMode>,
);
