import React, { type ReactNode, useCallback, useMemo, useState } from 'react';
import { Icon, Tabs, TabsList, TabsTrigger, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { FoundationLikeMultiSelect } from '../controls/FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import {
  Menu,
  MenuItem,
  MenuSection,
} from '../controls/FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';

export type CoreTabbedTableOptionItem<TConfig> = {
  readonly key: string;
  readonly label: string;
  readonly config: TConfig;
};

export type CoreTabbedTableTabItem<TConfig> = {
  readonly key: string;
  readonly label: string;
  readonly footerWarning?: ReactNode;
  readonly table?: TConfig;
  readonly control?: {
    readonly key: string;
    readonly label: string;
    readonly defaultOptionKey?: string;
    readonly options: readonly CoreTabbedTableOptionItem<TConfig>[];
  };
};

export type AnalyticsTabbedTableShellProps<TConfig> = {
  readonly title: string;
  readonly tooltip?: string;
  readonly tabs: readonly CoreTabbedTableTabItem<TConfig>[];
  readonly defaultActiveTabKey?: string;
  readonly activeTabKey?: string;
  readonly onActiveTabChange?: (tabKey: string) => void;
  readonly chartControl?: ReactNode;
  readonly headerActions?: ReactNode;
  readonly renderTable: (config: TConfig, context: { readonly activeKey: string }) => ReactNode;
};

/**
 * Config-free tabbed table shell with Foundation Tabs, optional per-tab option
 * selector dropdown, header actions/controls, and per-tab footer warnings.
 */
export function AnalyticsTabbedTableShell<TConfig>({
  title,
  tooltip,
  tabs,
  defaultActiveTabKey,
  activeTabKey: controlledActiveTabKey,
  onActiveTabChange,
  chartControl,
  headerActions,
  renderTable,
}: AnalyticsTabbedTableShellProps<TConfig>) {
  const [uncontrolledTabKey, setUncontrolledTabKey] = useState<string>(
    () => defaultActiveTabKey ?? tabs[0]?.key ?? '',
  );
  const [selectedOptionByControlKey, setSelectedOptionByControlKey] = useState<
    Readonly<Record<string, string>>
  >({});

  const resolvedTabKey = tabs.some((t) => t.key === (controlledActiveTabKey ?? uncontrolledTabKey))
    ? (controlledActiveTabKey ?? uncontrolledTabKey)
    : (tabs[0]?.key ?? '');

  const handleTabSelect = useCallback(
    (nextKey: string) => {
      if (!tabs.some((t) => t.key === nextKey)) {
        return;
      }
      if (controlledActiveTabKey === undefined) {
        setUncontrolledTabKey(nextKey);
      }
      onActiveTabChange?.(nextKey);
    },
    [controlledActiveTabKey, onActiveTabChange, tabs],
  );

  const activeTab = useMemo(
    () => tabs.find((t) => t.key === resolvedTabKey) ?? tabs[0],
    [resolvedTabKey, tabs],
  );

  const activeControl = activeTab?.control;
  const selectedOptionKey = useMemo(() => {
    if (!activeControl) {
      return undefined;
    }
    const persisted = selectedOptionByControlKey[activeControl.key];
    if (persisted && activeControl.options.some((opt) => opt.key === persisted)) {
      return persisted;
    }
    return activeControl.defaultOptionKey ?? activeControl.options[0]?.key;
  }, [activeControl, selectedOptionByControlKey]);

  const handleOptionChange = useCallback(
    (values: string[]) => {
      if (!activeControl) {
        return;
      }
      const next = values.toReversed().find((v) => v !== selectedOptionKey) ?? values[0];
      if (next) {
        setSelectedOptionByControlKey((prev) => ({ ...prev, [activeControl.key]: next }));
      }
    },
    [activeControl, selectedOptionKey],
  );

  const activeTableConfig = useMemo(() => {
    if (activeControl && selectedOptionKey) {
      return activeControl.options.find((opt) => opt.key === selectedOptionKey)?.config;
    }
    return activeTab?.table;
  }, [activeControl, activeTab, selectedOptionKey]);

  const formatControlValue = useCallback(
    ([val]: string[]) => activeControl?.options.find((opt) => opt.key === val)?.label ?? val ?? '',
    [activeControl],
  );

  return (
    <div className='flex flex-col gap-medium width-full min-width-0'>
      <div className='flex wrap items-center justify-between gap-medium width-full'>
        <div className='flex items-center gap-xsmall min-width-0'>
          <h3 className='text-heading-small content-emphasis'>{title}</h3>
          {tooltip ? (
            <Tooltip title={tooltip} position='top-center'>
              <TooltipTrigger asChild>
                <span className='inline-flex items-center cursor-pointer'>
                  <Icon name='icon-regular-circle-i' size='Small' />
                </span>
              </TooltipTrigger>
            </Tooltip>
          ) : null}
        </div>
        <div className='flex items-center gap-small'>
          {chartControl != null ? <span className='[display:contents]'>{chartControl}</span> : null}
          {headerActions != null ? (
            <span className='[display:contents]'>{headerActions}</span>
          ) : null}
        </div>
      </div>

      <div className='flex wrap items-center justify-between gap-small width-full'>
        <Tabs
          value={resolvedTabKey}
          onValueChange={handleTabSelect}
          size='Medium'
          variant='Inlined'>
          <TabsList>
            {tabs.map((tab) => (
              <TabsTrigger key={tab.key} value={tab.key} className='padding-x-medium'>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {activeControl && selectedOptionKey ? (
          <div className='min-width-[200px]'>
            <FoundationLikeMultiSelect
              label={activeControl.label}
              placeholder={activeControl.label}
              size='Small'
              value={[selectedOptionKey]}
              onValueChange={handleOptionChange}
              formatValue={formatControlValue}>
              <Menu>
                <MenuSection>
                  {activeControl.options.map((opt) => (
                    <MenuItem key={opt.key} value={opt.key} title={opt.label} />
                  ))}
                </MenuSection>
              </Menu>
            </FoundationLikeMultiSelect>
          </div>
        ) : null}
      </div>

      {activeTableConfig !== undefined ? (
        <div
          key={`${resolvedTabKey}:${selectedOptionKey ?? ''}`}
          className='width-full min-width-0'>
          {renderTable(activeTableConfig, {
            activeKey: `${resolvedTabKey}:${selectedOptionKey ?? ''}`,
          })}
        </div>
      ) : null}

      {activeTab?.footerWarning != null ? (
        <div className='text-body-small content-muted'>
          <span className='[display:contents]'>{activeTab.footerWarning}</span>
        </div>
      ) : null}
    </div>
  );
}
