import type { FunctionComponent } from 'react';
import React, { createContext, useContext, useMemo } from 'react';
import { AnalyticsHostEntityMapOverride } from '@rbx/creator-analytics/core';

type DeveloperProductNameMapBundle = {
  developerProductNamesMap: ReadonlyMap<string, string>;
};

const emptyDeveloperProductNamesMap: ReadonlyMap<string, string> = new Map<string, string>();

export const DeveloperProductNameMapContext = createContext<DeveloperProductNameMapBundle>({
  developerProductNamesMap: emptyDeveloperProductNamesMap,
});
DeveloperProductNameMapContext.displayName = 'DeveloperProductNameMapContext';

export const useDeveloperProductNameMapFromContext = (): DeveloperProductNameMapBundle => {
  return useContext(DeveloperProductNameMapContext);
};

type DeveloperProductNameMapProviderProps = React.PropsWithChildren<{
  /** Developer product id to name. */
  namesMap: ReadonlyMap<string, string>;
}>;

// Names developer product breakdown values (e.g. ad reward items) for the charts
// and tables below it. Unlike the other name map providers it does not fetch:
// the surfaces that break down by developer product already hold the names.
export const DeveloperProductNameMapProvider: FunctionComponent<
  DeveloperProductNameMapProviderProps
> = ({ namesMap, children }) => {
  const value = useMemo(() => ({ developerProductNamesMap: namesMap }), [namesMap]);
  return (
    <DeveloperProductNameMapContext.Provider value={value}>
      <AnalyticsHostEntityMapOverride entityMaps={value}>{children}</AnalyticsHostEntityMapOverride>
    </DeveloperProductNameMapContext.Provider>
  );
};
