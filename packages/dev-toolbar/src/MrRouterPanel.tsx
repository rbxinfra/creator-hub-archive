import React, { useState, type FC } from 'react';
import { Button, TextInput } from '@rbx/foundation-ui';
import { labels } from './labels';
import { formatLabel } from './status';
import type { ToolbarMrRouter } from './types';

// MEM's environment naming rule: 3–16 lowercase letters, digits, or single hyphens.
const ENV_NAME = /^(?=.{3,16}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Sets or clears the browser's MrRouter environment. Hosts may reload on a change, as Creator Hub
 * does, so a save is the panel's last action there; other hosts see `current` update.
 */
const MrRouterPanel: FC<{ current: string; setEnvName: ToolbarMrRouter['setEnvName'] }> = ({
  current,
  setEnvName,
}) => {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string>();

  const save = (name: string | null) => {
    try {
      setEnvName(name);
      setDraft('');
      setError(undefined);
    } catch {
      setError(labels.mrRouterSaveError);
    }
  };

  return (
    <form
      className='flex flex-col gap-small'
      onSubmit={(event) => {
        event.preventDefault();
        const name = draft.trim();
        if (ENV_NAME.test(name)) {
          save(name);
        } else {
          setError(labels.mrRouterInvalid);
        }
      }}>
      <TextInput
        size='Small'
        label={labels.mrRouterEnvironment}
        placeholder={labels.mrRouterPlaceholder}
        value={draft}
        error={error}
        onChange={(event) => {
          setDraft(event.target.value);
          setError(undefined);
        }}
      />
      <span className='text-caption-small content-muted'>
        {formatLabel(labels.mrRouterCurrent, { name: current || labels.mrRouterDefault })}
      </span>
      <div className='flex gap-small'>
        <Button type='submit' size='Small' variant='Emphasis' isDisabled={draft.trim() === ''}>
          {labels.mrRouterSet}
        </Button>
        <Button
          type='button'
          size='Small'
          variant='Standard'
          isDisabled={current === ''}
          onClick={() => save(null)}>
          {labels.mrRouterClear}
        </Button>
      </div>
    </form>
  );
};

export default MrRouterPanel;
