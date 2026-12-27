import { useContext, type FC, type PropsWithChildren, type ReactNode } from 'react';
import { AnalyticsContextLayerOuterProvider } from '../context/AnalyticsContextLayerProvider';
import {
  BreakdownColorConsistencyContext,
  BreakdownColorConsistencyProvider,
} from '../context/BreakdownColorConsistencyContext';
import ExperienceAnalyticsPageContextProvider from '../context/ExperienceAnalyticsPageContextProvider';
import { UniverseResourceProvider } from '../context/resourceContexts/UniverseResourceProvider';
import { SharedAnalyticsPageProviders } from './getSharedAnalyticsWrapper';

// Standalone tabs don't have the persistent universe analytics shell.
function TabBreakdownColors({ children }: PropsWithChildren) {
  const parent = useContext(BreakdownColorConsistencyContext);
  return parent ? (
    children
  ) : (
    <BreakdownColorConsistencyProvider>{children}</BreakdownColorConsistencyProvider>
  );
}

export const UniverseAnalyticsTabLayoutProviders: FC<PropsWithChildren> = ({ children }) => {
  'use memo';

  return (
    <SharedAnalyticsPageProviders>
      <AnalyticsContextLayerOuterProvider>
        <TabBreakdownColors>
          <UniverseResourceProvider>
            <ExperienceAnalyticsPageContextProvider>
              {children}
            </ExperienceAnalyticsPageContextProvider>
          </UniverseResourceProvider>
        </TabBreakdownColors>
      </AnalyticsContextLayerOuterProvider>
    </SharedAnalyticsPageProviders>
  );
};

export default function getUniverseAnalyticsTabLayout(page: NonNullable<ReactNode>) {
  return <UniverseAnalyticsTabLayoutProviders>{page}</UniverseAnalyticsTabLayoutProviders>;
}
