import type { ReactElement, ReactNode } from 'react';
import React, { memo, useCallback, useMemo } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import type { ChartCardProps } from './ChartCard';
import ChartCard from './ChartCard';
import type { ChartPlaceholderProps } from './ChartPlaceholder';

type LabelOnlyTabSpec<TTabKey> = {
  key: TTabKey;
  label: ReactNode;
  abnormalState?: ChartPlaceholderProps;
};

interface TabbedTimeComparatorChartsCardContainerProps<TTabKey> extends Omit<
  ChartCardProps,
  'subTitle' | 'abnormalState'
> {
  tabSpecs: Array<LabelOnlyTabSpec<TTabKey>>;
  subtitleComponent?: ReactElement | null;
  activeTabKey: TTabKey;
  onActiveTabChanged: (tabKey: TTabKey) => void;
}

const TabbedTimeComparatorChartsCardContainer = <TTabKey extends string | number>({
  children,
  titleLabel,
  titleTooltipLabel,
  footerContent,
  downloadAction,
  overflowMenuContent,
  subtitleComponent,
  tabSpecs,
  activeTabKey,
  onActiveTabChanged,
  slots,
}: React.PropsWithChildren<TabbedTimeComparatorChartsCardContainerProps<TTabKey>>) => {
  // Foundation tabs identify tabs by string value, while tab keys may also be numbers.
  const handleTabChange = useCallback(
    (value: string) => {
      const selectedTab = tabSpecs.find(({ key }) => String(key) === value);
      if (selectedTab) {
        onActiveTabChanged(selectedTab.key);
      }
    },
    [onActiveTabChanged, tabSpecs],
  );

  const subTitle = useMemo(() => {
    return (
      <div className='flex flex-col justify-between padding-top-small padding-bottom-xsmall'>
        {subtitleComponent}
        <Tabs
          value={String(activeTabKey)}
          onValueChange={handleTabChange}
          variant='Inlined'
          fitBehavior='Fit'
          size='Medium'>
          <TabsList aria-label='tabs'>
            {tabSpecs.map(({ key, label }) => (
              <TabsTrigger value={String(key)} key={key}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
    );
  }, [activeTabKey, handleTabChange, subtitleComponent, tabSpecs]);

  const abnormalState = useMemo(() => {
    const activeTab = tabSpecs.find((tab) => tab.key === activeTabKey);
    return activeTab?.abnormalState;
  }, [activeTabKey, tabSpecs]);

  return (
    <ChartCard
      titleLabel={titleLabel}
      titleTooltipLabel={titleTooltipLabel}
      downloadAction={downloadAction}
      overflowMenuContent={overflowMenuContent}
      footerContent={footerContent}
      subTitle={subTitle}
      abnormalState={abnormalState}
      slots={slots}>
      {children}
    </ChartCard>
  );
};

export default memo(TabbedTimeComparatorChartsCardContainer);
