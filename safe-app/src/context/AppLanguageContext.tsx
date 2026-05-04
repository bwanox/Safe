import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getSettings, saveSettings, SupportedAppLanguage } from '../services/storage';

interface AppLanguageContextValue {
  preferredLanguage: SupportedAppLanguage;
  setPreferredLanguage: (language: SupportedAppLanguage) => Promise<void>;
  ready: boolean;
}

const AppLanguageContext = createContext<AppLanguageContextValue | undefined>(undefined);

export function AppLanguageProvider({ children }: { children: React.ReactNode }) {
  const [preferredLanguage, setPreferredLanguageState] = useState<SupportedAppLanguage>('darija');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const settings = await getSettings();
      setPreferredLanguageState(settings.preferredLanguage || 'darija');
      setReady(true);
    })();
  }, []);

  const setPreferredLanguage = async (language: SupportedAppLanguage) => {
    setPreferredLanguageState(language);
    await saveSettings({ preferredLanguage: language });
  };

  const value = useMemo(
    () => ({
      preferredLanguage,
      setPreferredLanguage,
      ready,
    }),
    [preferredLanguage, ready]
  );

  return <AppLanguageContext.Provider value={value}>{children}</AppLanguageContext.Provider>;
}

export function useAppLanguage() {
  const context = useContext(AppLanguageContext);
  if (!context) {
    throw new Error('useAppLanguage must be used within AppLanguageProvider');
  }
  return context;
}
