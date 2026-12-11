import React, { type FC, type ReactNode } from 'react';
import {
  Icon,
  Tabs,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipTrigger,
  clsx,
} from '@rbx/foundation-ui';
import {
  AnalyticsControlBar,
  type AnalyticsControlBarProps,
} from '../controls/FilterControls/AnalyticsControlBar';

export type CoreChartGridSpan = 3 | 4 | 6 | 8 | 9 | 12;

const MEDIUM_SPAN_CLASS_BY_COLS: Readonly<Record<CoreChartGridSpan, string>> = {
  3: 'medium:[grid-column:span_3_/_span_3]',
  4: 'medium:[grid-column:span_4_/_span_4]',
  6: 'medium:[grid-column:span_6_/_span_6]',
  8: 'medium:[grid-column:span_8_/_span_8]',
  9: 'medium:[grid-column:span_9_/_span_9]',
  12: 'medium:[grid-column:span_12_/_span_12]',
};

/**
 * Renders element/null children directly (preserving `:empty`, `:has(> ...)`,
 * and direct-child CSS Grid/Flex selectors) while wrapping bare text primitives
 * in a `<span>` so browser auto-translation cannot corrupt React's fiber tree.
 */
export const SafeChildren: FC<{ readonly children: ReactNode }> = ({ children }) => {
  if (typeof children === 'string' || typeof children === 'number') {
    return <span>{children}</span>;
  }
  return children;
};

export type AnalyticsChartGridProps = {
  readonly children: ReactNode;
  readonly className?: string;
};

export const AnalyticsChartGrid: FC<AnalyticsChartGridProps> = ({ children, className }) => (
  <div
    className={clsx(
      'grid [grid-template-columns:repeat(12,minmax(0,1fr))] gap-large width-full min-width-0',
      className,
    )}>
    <SafeChildren>{children}</SafeChildren>
  </div>
);

export type AnalyticsChartGridItemProps = {
  readonly colSpan?: CoreChartGridSpan;
  readonly children: ReactNode;
  readonly className?: string;
};

export const AnalyticsChartGridItem: FC<AnalyticsChartGridItemProps> = ({
  colSpan = 6,
  children,
  className,
}) => (
  <div
    className={clsx(
      'empty:hidden [grid-column:span_12_/_span_12] min-width-0',
      MEDIUM_SPAN_CLASS_BY_COLS[colSpan],
      className,
    )}>
    <SafeChildren>{children}</SafeChildren>
  </div>
);

export type AnalyticsSectionHeaderProps = {
  readonly title: string;
  readonly subtitle?: string;
  readonly descriptionNode?: ReactNode;
  readonly tooltip?: string;
  readonly headerAdornment?: ReactNode;
  readonly actions?: ReactNode;
  readonly id?: string;
  readonly className?: string;
};

export const AnalyticsSectionHeader: FC<AnalyticsSectionHeaderProps> = ({
  title,
  subtitle,
  descriptionNode,
  tooltip,
  headerAdornment,
  actions,
  id,
  className,
}) => (
  <div
    id={id}
    className={clsx('flex wrap items-center justify-between gap-medium width-full', className)}>
    <div className='flex flex-col gap-xxsmall min-width-0'>
      <div className='flex items-center gap-xsmall'>
        <h2 className='text-heading-medium content-emphasis'>{title}</h2>
        {tooltip ? (
          <Tooltip title={tooltip} position='top-center'>
            <TooltipTrigger asChild>
              <span className='inline-flex items-center cursor-pointer'>
                <Icon name='icon-regular-circle-i' size='Small' />
              </span>
            </TooltipTrigger>
          </Tooltip>
        ) : null}
        {headerAdornment != null ? (
          <span className='[display:contents]'>{headerAdornment}</span>
        ) : null}
      </div>
      {subtitle ? <p className='text-body-medium content-default'>{subtitle}</p> : null}
      {descriptionNode != null ? (
        <div className='text-body-medium content-default'>
          <span className='[display:contents]'>{descriptionNode}</span>
        </div>
      ) : null}
    </div>
    {actions != null ? <span className='[display:contents]'>{actions}</span> : null}
  </div>
);

export type CoreSurfaceTabItem = {
  readonly id: string;
  readonly label: string;
};

export type AnalyticsSurfaceLayoutProps = {
  readonly title?: string;
  readonly description?: ReactNode;
  readonly headerActions?: ReactNode;
  readonly tabs?: readonly CoreSurfaceTabItem[];
  readonly activeTabId?: string;
  readonly onTabChange?: (tabId: string) => void;
  readonly heroContent?: ReactNode;
  readonly controlBarProps?: AnalyticsControlBarProps;
  readonly controlBar?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
};

export const AnalyticsSurfaceLayout: FC<AnalyticsSurfaceLayoutProps> = ({
  title,
  description,
  headerActions,
  tabs,
  activeTabId,
  onTabChange,
  heroContent,
  controlBarProps,
  controlBar,
  children,
  className,
}) => {
  const showTabs = Boolean(tabs && tabs.length > 1 && activeTabId && onTabChange);

  return (
    <div className={clsx('flex flex-col width-full min-width-0 gap-large', className)}>
      {title || description != null || headerActions != null ? (
        <div className='flex flex-col gap-medium'>
          {title || headerActions != null ? (
            <div className='flex wrap items-center justify-between gap-medium'>
              {title ? <h1 className='text-heading-large content-emphasis'>{title}</h1> : <div />}
              {headerActions != null ? (
                <span className='[display:contents]'>{headerActions}</span>
              ) : null}
            </div>
          ) : null}
          {description != null ? (
            <div className='text-body-medium content-default'>
              <span className='[display:contents]'>{description}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {showTabs && tabs && activeTabId && onTabChange ? (
        <Tabs
          value={activeTabId}
          onValueChange={onTabChange}
          size='Medium'
          variant='Inlined'
          fitBehavior='Fit'>
          <TabsList>
            {tabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} className='padding-x-medium'>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}

      {heroContent != null ? <SafeChildren>{heroContent}</SafeChildren> : null}

      {controlBar !== undefined ? (
        <SafeChildren>{controlBar}</SafeChildren>
      ) : controlBarProps ? (
        <AnalyticsControlBar {...controlBarProps} />
      ) : null}

      <div className='flex flex-col width-full min-width-0 gap-large'>
        <SafeChildren>{children}</SafeChildren>
      </div>
    </div>
  );
};

export default AnalyticsSurfaceLayout;
