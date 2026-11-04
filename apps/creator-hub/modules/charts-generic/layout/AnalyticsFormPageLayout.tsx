import type { FunctionComponent, ReactNode } from 'react';

export type AnalyticsFormPageLayoutProps = {
  children: ReactNode;
};

/** 12-column form content: full width through medium, 8 columns at large, 6 at xlarge. */
export const AnalyticsFormPageLayout: FunctionComponent<AnalyticsFormPageLayoutProps> = ({
  children,
}) => (
  <div className='grid width-full [grid-template-columns:repeat(12,minmax(0,1fr))]'>
    <div className='min-width-0 [grid-column:span_12] large:[grid-column:span_8] xlarge:[grid-column:span_6]'>
      {children}
    </div>
  </div>
);
