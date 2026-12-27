import type { ComponentType, FunctionComponent } from 'react';
import React from 'react';
import { UIThemeProvider } from '@rbx/ui';

export default function withTheme<T extends React.JSX.IntrinsicAttributes | object>(
  WrappedComponent: ComponentType<T>,
) {
  const displayName = WrappedComponent.displayName || WrappedComponent.name || 'Component';

  // oxlint-disable-next-line unicorn/consistent-function-scoping -- false positive: this renders the captured `WrappedComponent`, a JSX reference the rule doesn't count
  const WithNavigationWrapper: FunctionComponent<T> = (props) => {
    return (
      <UIThemeProvider>
        <WrappedComponent {...props} />
      </UIThemeProvider>
    );
  };
  WithNavigationWrapper.displayName = `withTheme(${displayName})`;

  return WithNavigationWrapper;
}
