import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_CATEGORIES } from '@/constants/categories';
import { getDatabase } from '@/db/database';
import {
  getAppSettings,
  listCategories,
  updateAppSetting,
} from '@/db/receiptRepository';
import type { AppSettings, Category } from '@/types/receipt';

interface DatabaseContextValue {
  ready: boolean;
  error: string | null;
  categories: Category[];
  settings: AppSettings;
  revision: number;
  notifyChanged: () => void;
  setSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => Promise<void>;
}

const DEFAULT_SETTINGS: AppSettings = {
  defaultCurrency: 'MYR',
  ocrScript: 'both',
  autoSaveHighConfidence: false,
};

const DatabaseContext = createContext<DatabaseContextValue>({
  ready: false,
  error: null,
  categories: DEFAULT_CATEGORIES,
  settings: DEFAULT_SETTINGS,
  revision: 0,
  notifyChanged: () => {},
  setSetting: async () => {},
});

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await getDatabase();
        const [cats, loadedSettings] = await Promise.all([
          listCategories(),
          getAppSettings(),
        ]);
        if (!mounted) return;
        setCategories(cats);
        setSettings(loadedSettings);
        setReady(true);
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Failed to initialize database');
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const notifyChanged = useCallback(() => {
    setRevision((prev) => prev + 1);
  }, []);

  const setSetting = useCallback(
    async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      await updateAppSetting(key, value);
      setSettings((prev) => ({ ...prev, [key]: value }));
      setRevision((prev) => prev + 1);
    },
    []
  );

  return (
    <DatabaseContext.Provider
      value={{
        ready,
        error,
        categories,
        settings,
        revision,
        notifyChanged,
        setSetting,
      }}>
      {children}
    </DatabaseContext.Provider>
  );
}

export function useDatabase() {
  return useContext(DatabaseContext);
}
