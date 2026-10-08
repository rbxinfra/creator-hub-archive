/**
 * ⚠️ DEPRECATED — Client Settings provider (`useSettings`).
 *
 * Do NOT use `useSettings` for new feature flags. Use Runtime Feature Flags (`@rbx/flags`)
 * via `useFlag` instead — see `docs/FEATURE_FLAGS.md`. `useSettings` is retained only to
 * read existing client settings until they are migrated or removed.
 */

/*
 * This module is slated for removal in the CRF-7125 useSettings/SettingsProvider
 * decommission. The findings below are all pre-existing and not worth refactoring
 * in a file that's going away, so they're suppressed at file level.
 */
/* oxlint-disable react/refs */
/* oxlint-disable oxc/no-accumulating-spread */
/* oxlint-disable typescript/no-unsafe-type-assertion */
/* oxlint-disable typescript/no-floating-promises */
import type { FunctionComponent } from 'react';
import React, { useEffect, useMemo, useRef, useState, useContext, createContext } from 'react';
import type TSettingsStatus from '../interfaces/TSettingsStatus';
import type { TSettings } from './settingsHelpers';
import { defaultSettings, getClientSettings } from './settingsHelpers';

export type TSettingsContext = TSettingsStatus & {
  settings: TSettings;
};

export const SettingsContext = createContext<TSettingsContext>({
  settings: { ...defaultSettings },
  status: 'initial',
  isFetched: false,
});

export const useSettings = () => {
  const { settings: rawSettings, status, isFetched } = useContext(SettingsContext);

  const stableSettingsRef = useRef(rawSettings);
  const settings = useMemo(() => {
    const prev = stableSettingsRef.current;
    const keys = Object.keys(rawSettings) as Array<keyof TSettings>;
    const changed = keys.some((k) => rawSettings[k] !== prev[k]);
    if (changed) {
      stableSettingsRef.current = rawSettings;
    }
    return stableSettingsRef.current;
  }, [rawSettings]);

  return { settings, status, isFetched };
};

export const SettingsProvider: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const [settingsContext, setSettingsContext] = useState<TSettingsContext>(() => ({
    settings: { ...defaultSettings },
    status: 'initial',
    isFetched: false,
  }));

  useEffect(() => {
    const getSettings = async () => {
      const result = await Promise.allSettled([getClientSettings()]);
      const parsedSettings = result.reduce(
        (acc, curr) => ({
          ...acc,
          ...(curr.status === 'fulfilled' ? curr.value : {}),
        }),
        defaultSettings,
      );
      const settingsStatus = result.find((setting) => setting.status === 'rejected');
      setSettingsContext({
        settings: parsedSettings,
        isFetched: true,
        status: settingsStatus ? 'error' : 'success',
      });
    };

    getSettings();
  }, []);

  return <SettingsContext.Provider value={settingsContext}>{children}</SettingsContext.Provider>;
};

export default SettingsProvider;
