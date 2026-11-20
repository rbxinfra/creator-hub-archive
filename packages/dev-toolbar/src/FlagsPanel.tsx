import React, { useMemo, useState, type FC } from 'react';
import { useForm, useFormContext, useWatch } from 'react-hook-form';
import { Button, Chip, SearchInput } from '@rbx/foundation-ui';
import { FlagToggle } from './FlagToggle';
import { labels } from './labels';
import type { ToolbarFlag, ToolbarForm } from './types';

type FlagsPanelProps = { flags: readonly ToolbarFlag[] };

// Scrolls long lists so the panel's actions stay in view.
const LIST_MAX_HEIGHT = 340;

const FlagsPanel: FC<FlagsPanelProps> = ({ flags }) => {
  const form = useForm<{ search: string; namespace: string }>({
    defaultValues: { search: '', namespace: '' },
  });
  const { search, namespace } = useWatch({ control: form.control });
  const { getValues, reset } = useFormContext<ToolbarForm>();
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const namespaces = useMemo(() => [...new Set(flags.map((flag) => flag.namespace))], [flags]);
  const visibleFlags = useMemo(() => {
    const query = search?.trim().toLowerCase() ?? '';
    return flags.filter(
      (flag) =>
        (!namespace || namespace === flag.namespace) &&
        `${flag.name} ${flag.namespace}`.toLowerCase().includes(query),
    );
  }, [flags, namespace, search]);

  const copyFlags = async () => {
    try {
      const values = getValues('flags');
      const snapshot = flags.map((flag) => ({
        namespace: flag.namespace,
        name: flag.name,
        value: values[flag.id],
      }));
      await navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
  };

  return (
    <div className='flex flex-col gap-medium'>
      <SearchInput
        size='Small'
        aria-label={labels.search}
        placeholder={labels.search}
        {...form.register('search')}
      />
      <div className='flex wrap gap-xsmall'>
        {[
          ['', labels.allNamespaces] as const,
          ...namespaces.map((name) => [name, name] as const),
        ].map(([value, text]) => (
          <Chip
            key={value || text}
            size='Small'
            text={text}
            isChecked={namespace === value}
            onCheckedChange={() => form.setValue('namespace', value)}
          />
        ))}
      </div>
      <div data-dev-toolbar-flag-list className='scroll-y' style={{ maxHeight: LIST_MAX_HEIGHT }}>
        {visibleFlags.length ? (
          visibleFlags.map((flag, index) => (
            <FlagToggle key={flag.id} flag={flag} showNamespace divided={index > 0} />
          ))
        ) : (
          <p className='text-body-small content-muted padding-y-large'>{labels.empty}</p>
        )}
      </div>
      <div className='flex items-center justify-between gap-small'>
        <Button
          size='Small'
          variant='Standard'
          onClick={() =>
            reset({ flags: Object.fromEntries(flags.map((flag) => [flag.id, flag.enabled])) })
          }>
          {labels.reset}
        </Button>
        <div className='flex items-center gap-small'>
          <output className='text-caption-small content-muted'>
            {copyState === 'copied'
              ? labels.copied
              : copyState === 'error'
                ? labels.copyFailed
                : ''}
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
