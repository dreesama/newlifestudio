import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type Language = 'en' | 'ceb';

export interface BiText {
  en: string;
  ceb: string;
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (text: BiText) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem('nlcjc-ph-lang');
      return saved === 'ceb' ? 'ceb' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('nlcjc-ph-lang', lang);
      document.documentElement.lang = lang === 'ceb' ? 'ceb' : 'en';
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'en' ? 'ceb' : 'en'));
  }, []);

  const t = useCallback(
    (text: BiText) => (lang === 'ceb' ? text.ceb : text.en),
    [lang],
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
