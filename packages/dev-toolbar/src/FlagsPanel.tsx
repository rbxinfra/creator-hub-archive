import React, { useDeferredValue, useEffect, useState, type FC, type ReactElement } from 'react';
import { Button, SearchInput } from '@rbx/foundation-ui';
import { evaluateFlagItem, flagKey } from './flagItems';
import { FlagOverrideRow } from './FlagOverrideRow';
import { labels } from './labels';
import { formatLabel } from './status';
import type { ToolbarFlags } from './types';
import { useRecentlyChangedFlags } from './useRecentlyChangedFlags';

// Scrolls long lists so the panel's actions stay in view.
const LIST_MAX_HEIGHT = 340;
// How long the Copy JSON status stays visible.
const COPY_STATUS_MS = 3000;

/**
 * A list section's header. It sticks to the top of the list while its own section scrolls under
 * it, so the next section's header pushes it out.
 */
const SectionHeader: FC<{ title: string; count: number; action?: ReactElement }> = ({
  title,
  count,
  action,
}) => (
  <div className='sticky top-[0px] [z-index:1] flex items-center justify-between gap-small padding-y-xsmall bg-surface-100 stroke-default [border-bottom-style:solid] [border-bottom-width:var(--stroke-thin)]'>
    <span className='text-label-small content-emphasis'>{title}</span>
    <span className='flex items-center gap-small'>
      <span className='text-caption-small content-muted'>{count.toLocaleString()}</span>
      {action}
    </span>
  </div>
);

const FlagsPanel: FC<{ flags: ToolbarFlags }> = ({ flags }) => {
  const { contexts } = flags;
  const [query, setQuery] = useState('');
  const search = useDeferredValue(query).trim().toLowerCase();
  const { recentKeys, recordFlagChange, clearRecentlyChanged } = useRecentlyChangedFlags();
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  useEffect(() => {
    if (copyState === 'idle') {
      return undefined;
    }
    const timer = setTimeout(() => setCopyState('idle'), COPY_STATUS_MS);
    return () => clearTimeout(timer);
  }, [copyState]);

  const items = [...flags.items].sort(
    (a, b) =>
      a.metadata.namespace.localeCompare(b.metadata.namespace) ||
      a.metadata.name.localeCompare(b.metadata.name),
  );
  // Matching namespaces too finds a team's flags; the list is already grouped by namespace.
  const visible = items.filter(
    ({ metadata }) =>
      metadata.name.toLowerCase().includes(search) ||
      metadata.namespace.toLowerCase().includes(search),
  );
  // `Map.groupBy` needs Safari 17.4.
  const byNamespace = new Map<string, typeof visible>();
  visible.forEach((item) => {
    const group = byNamespace.get(item.metadata.namespace);
    if (group) {
      group.push(item);
    } else {
      byNamespace.set(item.metadata.namespace, [item]);
    }
  });
  const visibleByKey = new Map(visible.map((item) => [flagKey(item.metadata), item]));
  const recentItems = recentKeys.flatMap((key) => visibleByKey.get(key) ?? []);
  const context = [
    contexts?.universeId === undefined
      ? null
      : formatLabel(labels.universeContext, { id: contexts.universeId }),
    contexts?.groupId === undefined
      ? null
      : formatLabel(labels.groupContext, { id: contexts.groupId }),
  ]
    .filter((part) => part !== null)
    .join(' · ');

  const copyFlags = async () => {
    // Clear the previous status so a repeated copy is announced again.
    setCopyState('idle');
    try {
      const values = await Promise.all(items.map((item) => evaluateFlagItem(item, contexts)));
      const snapshot: Record<string, Record<string, unknown>> = {};
      items.forEach(({ metadata }, index) => {
        (snapshot[metadata.namespace] ??= {})[metadata.name] = values[index];
      });
      await navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
  };

  return (
    <div className='flex flex-col gap-medium'>
      <span className='text-caption-small content-muted'>
        {context ? formatLabel(labels.flagContext, { context }) : labels.noFlagContext}
      </span>
      <SearchInput
        size='Small'
        aria-label={labels.search}
        placeholder={labels.search}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div
        data-dev-toolbar-flag-list
        className='flex flex-col gap-medium scroll-y'
        style={{ maxHeight: LIST_MAX_HEIGHT }}>
        {recentItems.length > 0 && (
          <div className='flex flex-col'>
            <SectionHeader
              title={labels.recentlyChanged}
              count={recentItems.length}
              action={
                <Button size='XSmall' variant='Link' onClick={clearRecentlyChanged}>
                  {labels.clearRecent}
                </Button>
              }
            />
            {recentItems.map((item, index) => (
              <FlagOverrideRow
                key={`recent-${flagKey(item.metadata)}`}
                divided={index > 0}
                item={item}
                contexts={contexts}
                onOverrideChange={recordFlagChange}
              />
            ))}
          </div>
        )}
        {visible.length === 0 ? (
          <p className='text-body-small content-muted padding-y-large'>{labels.empty}</p>
        ) : (
          [...byNamespace].map(([group, groupItems]) => (
            <div key={group} className='flex flex-col'>
              <SectionHeader title={group} count={groupItems.length} />
              {groupItems.map((item, index) => (
                <FlagOverrideRow
                  key={flagKey(item.metadata)}
                  divided={index > 0}
                  item={item}
                  contexts={contexts}
                  onOverrideChange={recordFlagChange}
                />
              ))}
            </div>
          ))
        )}
      </div>
      <div className='flex items-center justify-between gap-small'>
        <Button size='Small' variant='Standard' onClick={() => window.rbxFlags.clear()}>
          {labels.resetAll}
        </Button>
        <div className='flex items-center gap-small'>
          <output className='text-caption-small content-muted'>
            {labels.copyStatus[copyState]}
          </output>
          <Button size='Small' variant='Standard' onClick={copyFlags}>
            {labels.copy}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default FlagsPanel;
