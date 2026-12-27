import type { ReactElement, ReactNode } from 'react';
import React from 'react';

export type MultiProviderProps = {
  providers: ReactElement[];
  children: ReactNode;
};

const MultiProvider = ({ providers, children }: MultiProviderProps): ReactElement =>
  providers.reduceRight<ReactElement>(
    // oxlint-disable-next-line react/no-clone-element -- nesting caller-built provider elements is this component's purpose
    (accumulated, provider) => React.cloneElement(provider, {}, accumulated),
    <>{children}</>,
  );

export default MultiProvider;
