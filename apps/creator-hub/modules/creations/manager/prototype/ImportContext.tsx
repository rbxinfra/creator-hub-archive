import { createContext, useContext, type ReactNode } from 'react';
import type { ImportQueuePersistenceOwner } from './importQueuePersistence';
import { useImportStore, type ImportAnalytics, type ImportStore } from './importStore';

const ImportContext = createContext<ImportStore | null>(null);

export function ImportProvider({
  analytics,
  children,
  persistenceOwner,
}: {
  analytics?: ImportAnalytics;
  children: ReactNode;
  persistenceOwner?: ImportQueuePersistenceOwner;
}) {
  const store = useImportStore(persistenceOwner, analytics);
  return <ImportContext.Provider value={store}>{children}</ImportContext.Provider>;
}

export function useImport(): ImportStore {
  const ctx = useContext(ImportContext);
  if (!ctx) {
    throw new Error('useImport must be used within ImportProvider');
  }
  return ctx;
}

export function useOptionalImport(): ImportStore | null {
  return useContext(ImportContext);
}
