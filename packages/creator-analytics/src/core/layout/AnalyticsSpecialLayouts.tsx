import React, {
  type FC,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { clsx } from '@rbx/foundation-ui';
import { FoundationLikeMultiSelect } from '../controls/FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import {
  Menu,
  MenuItem,
  MenuSection,
} from '../controls/FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';
import {
  AnalyticsSectionHeader,
  SafeChildren,
  type AnalyticsSectionHeaderProps,
} from './AnalyticsSurfaceLayout';

export const CoreSpecialLayoutType = {
  VerticalPriorityLayout: 'VerticalPriorityLayout',
  FullWidthLayout: 'FullWidthLayout',
  RowLayout: 'RowLayout',
  TwoPerRowLayout: 'TwoPerRowLayout',
  DropdownSelectorLayout: 'DropdownSelectorLayout',
  SectionTitle: 'SectionTitle',
} as const;
export type CoreSpecialLayoutType =
  (typeof CoreSpecialLayoutType)[keyof typeof CoreSpecialLayoutType];

const HIDE_WHEN_ALL_ITEMS_EMPTY = '[&:not(:has(>:not(:empty)))]:hidden';

export type AnalyticsResponsiveLayoutItemProps = {
  readonly layout?: CoreSpecialLayoutType;
  readonly stackOnCompact?: boolean;
  readonly children: ReactNode;
  readonly className?: string;
};

/**
 * Config-free responsive layout item container matching Creator Hub's layout
 * modes using pure Foundation Tailwind classes (no legacy `@rbx/ui` Grid).
 */
export const AnalyticsResponsiveLayoutItem: FC<AnalyticsResponsiveLayoutItemProps> = ({
  layout,
  stackOnCompact = false,
  children,
  className,
}) => {
  switch (layout) {
    case CoreSpecialLayoutType.FullWidthLayout:
    case CoreSpecialLayoutType.DropdownSelectorLayout:
    case CoreSpecialLayoutType.SectionTitle:
      return (
        <div
          className={clsx(
            'empty:hidden [grid-column:span_12_/_span_12] width-full min-width-0',
            className,
          )}>
          <SafeChildren>{children}</SafeChildren>
        </div>
      );
    case CoreSpecialLayoutType.RowLayout:
      return (
        <div className={clsx('empty:hidden shrink-0 min-width-0', className)}>
          <SafeChildren>{children}</SafeChildren>
        </div>
      );
    case CoreSpecialLayoutType.TwoPerRowLayout:
      return (
        <div
          className={clsx(
            'empty:hidden min-width-0',
            stackOnCompact
              ? '[grid-column:span_12_/_span_12] medium:[grid-column:span_6_/_span_6]'
              : '[grid-column:span_6_/_span_6]',
            className,
          )}>
          <SafeChildren>{children}</SafeChildren>
        </div>
      );
    case CoreSpecialLayoutType.VerticalPriorityLayout:
      return (
        <div
          className={clsx(
            'empty:hidden [grid-column:span_12_/_span_12] medium:[grid-column:span_6_/_span_6] flex flex-col gap-large min-width-0',
            className,
          )}>
          <SafeChildren>{children}</SafeChildren>
        </div>
      );
    case undefined:
    default:
      return (
        <div
          className={clsx(
            'empty:hidden [grid-column:span_12_/_span_12] medium:[grid-column:span_6_/_span_6] min-width-0',
            className,
          )}>
          <SafeChildren>{children}</SafeChildren>
        </div>
      );
  }
};

export type CoreDropdownSelectorItem<TItem> = {
  readonly key: string;
  readonly label: string;
  readonly value: TItem;
};

export type CoreSpecialLayoutSpec<TItem> =
  | {
      readonly type: typeof CoreSpecialLayoutType.VerticalPriorityLayout;
      readonly firstColumn: readonly TItem[];
      readonly secondColumn: readonly TItem[];
    }
  | {
      readonly type: typeof CoreSpecialLayoutType.FullWidthLayout;
      readonly items: readonly TItem[];
    }
  | {
      readonly type: typeof CoreSpecialLayoutType.RowLayout;
      readonly items: readonly TItem[];
    }
  | {
      readonly type: typeof CoreSpecialLayoutType.TwoPerRowLayout;
      readonly items: readonly TItem[];
      readonly stackOnCompact?: boolean;
    }
  | {
      readonly type: typeof CoreSpecialLayoutType.DropdownSelectorLayout;
      readonly id?: string;
      readonly label: string;
      readonly items: readonly CoreDropdownSelectorItem<TItem>[];
    }
  | ({
      readonly type: typeof CoreSpecialLayoutType.SectionTitle;
    } & AnalyticsSectionHeaderProps);

export type AnalyticsSpecialLayoutProps<TItem> = {
  readonly spec: CoreSpecialLayoutSpec<TItem>;
  readonly getItemKey: (item: TItem, index: number) => string;
  readonly renderItem: (item: TItem) => ReactNode;
};

const DropdownSelectorSpecialLayout = <TItem,>({
  id,
  label,
  items,
  renderItem,
}: {
  readonly id?: string;
  readonly label: string;
  readonly items: readonly CoreDropdownSelectorItem<TItem>[];
  readonly renderItem: (item: TItem) => ReactNode;
}) => {
  const [selectedKey, setSelectedKey] = useState<string>(() => items[0]?.key ?? '');
  const resolvedKey = items.some((it) => it.key === selectedKey)
    ? selectedKey
    : (items[0]?.key ?? '');
  const selectedItem = useMemo(
    () => items.find((it) => it.key === resolvedKey) ?? items[0],
    [items, resolvedKey],
  );
  const targetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!id || typeof window === 'undefined') {
      return;
    }
    if (window.location.hash === `#${id}`) {
      targetRef.current?.scrollIntoView?.({ behavior: 'smooth' });
    }
  }, [id]);

  const handleValueChange = useCallback(
    (nextValues: string[]) => {
      const next = nextValues.toReversed().find((v) => v !== resolvedKey) ?? nextValues[0];
      if (next) {
        setSelectedKey(next);
      }
    },
    [resolvedKey],
  );

  const formatValue = useCallback(
    ([val]: string[]) => items.find((it) => it.key === val)?.label ?? val ?? '',
    [items],
  );

  return (
    <div className='[grid-column:span_12_/_span_12] flex flex-col gap-medium width-full min-width-0'>
      <div className='max-width-[320px]'>
        <FoundationLikeMultiSelect
          label={label}
          placeholder={label}
          size='Medium'
          value={resolvedKey ? [resolvedKey] : []}
          onValueChange={handleValueChange}
          formatValue={formatValue}>
          <Menu>
            <MenuSection>
              {items.map((item) => (
                <MenuItem key={item.key} value={item.key} title={item.label} />
              ))}
            </MenuSection>
          </Menu>
        </FoundationLikeMultiSelect>
      </div>
      <div id={id} ref={targetRef} className='width-full min-width-0'>
        {selectedItem ? (
          <AnalyticsResponsiveLayoutItem
            key={selectedItem.key}
            layout={CoreSpecialLayoutType.DropdownSelectorLayout}>
            {renderItem(selectedItem.value)}
          </AnalyticsResponsiveLayoutItem>
        ) : null}
      </div>
    </div>
  );
};

export function AnalyticsSpecialLayout<TItem>({
  spec,
  getItemKey,
  renderItem,
}: AnalyticsSpecialLayoutProps<TItem>) {
  switch (spec.type) {
    case CoreSpecialLayoutType.VerticalPriorityLayout:
      return (
        <div
          className={clsx(
            '[grid-column:span_12_/_span_12] grid [grid-template-columns:repeat(12,minmax(0,1fr))] gap-large width-full min-width-0',
            HIDE_WHEN_ALL_ITEMS_EMPTY,
          )}>
          <AnalyticsResponsiveLayoutItem layout={CoreSpecialLayoutType.VerticalPriorityLayout}>
            {spec.firstColumn.map((item, idx) => (
              <SafeChildren key={getItemKey(item, idx)}>{renderItem(item)}</SafeChildren>
            ))}
          </AnalyticsResponsiveLayoutItem>
          <AnalyticsResponsiveLayoutItem layout={CoreSpecialLayoutType.VerticalPriorityLayout}>
            {spec.secondColumn.map((item, idx) => (
              <SafeChildren key={getItemKey(item, idx)}>{renderItem(item)}</SafeChildren>
            ))}
          </AnalyticsResponsiveLayoutItem>
        </div>
      );
    case CoreSpecialLayoutType.FullWidthLayout:
      return (
        <div
          className={clsx(
            '[grid-column:span_12_/_span_12] flex flex-col gap-large width-full min-width-0',
            HIDE_WHEN_ALL_ITEMS_EMPTY,
          )}>
          {spec.items.map((item, idx) => (
            <AnalyticsResponsiveLayoutItem
              key={getItemKey(item, idx)}
              layout={CoreSpecialLayoutType.FullWidthLayout}>
              {renderItem(item)}
            </AnalyticsResponsiveLayoutItem>
          ))}
        </div>
      );
    case CoreSpecialLayoutType.RowLayout:
      return (
        <div
          className={clsx(
            '[grid-column:span_12_/_span_12] flex flex-row gap-medium width-full min-width-0 [overflow-x:auto]',
            HIDE_WHEN_ALL_ITEMS_EMPTY,
          )}>
          {spec.items.map((item, idx) => (
            <AnalyticsResponsiveLayoutItem
              key={getItemKey(item, idx)}
              layout={CoreSpecialLayoutType.RowLayout}>
              {renderItem(item)}
            </AnalyticsResponsiveLayoutItem>
          ))}
        </div>
      );
    case CoreSpecialLayoutType.TwoPerRowLayout:
      return (
        <div
          data-raqi-layout='row'
          className={clsx(
            '[grid-column:span_12_/_span_12] grid [grid-template-columns:repeat(12,minmax(0,1fr))] gap-large width-full min-width-0',
            HIDE_WHEN_ALL_ITEMS_EMPTY,
          )}>
          {spec.items.map((item, idx) => (
            <AnalyticsResponsiveLayoutItem
              key={getItemKey(item, idx)}
              layout={CoreSpecialLayoutType.TwoPerRowLayout}
              stackOnCompact={spec.stackOnCompact}>
              {renderItem(item)}
            </AnalyticsResponsiveLayoutItem>
          ))}
        </div>
      );
    case CoreSpecialLayoutType.DropdownSelectorLayout:
      return (
        <DropdownSelectorSpecialLayout
          id={spec.id}
          label={spec.label}
          items={spec.items}
          renderItem={renderItem}
        />
      );
    case CoreSpecialLayoutType.SectionTitle: {
      const { type: _type, ...headerProps } = spec;
      return (
        <div className='[grid-column:span_12_/_span_12] width-full min-width-0'>
          <AnalyticsSectionHeader {...headerProps} />
        </div>
      );
    }
    default: {
      const exhaustiveCheck: never = spec;
      throw new Error(`Unsupported special layout type: ${String(exhaustiveCheck)}`);
    }
  }
}

export default AnalyticsSpecialLayout;
