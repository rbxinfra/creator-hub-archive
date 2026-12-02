import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { getOverride } from '@rbx/flags/overrides';
import { useLocalOverride } from './flagHooks';
import {
  formatValue,
  getValidOverride,
  type OnOverrideChange,
  type TextFlagMetadata,
} from './flagItems';

/**
 * Saves a typed value as an override. A cleared number input, or the value the flag was seen to
 * have without an override, removes the override instead of pinning a copy; an unchanged value
 * and numbers that don't parse are ignored.
 */
function commitTextOverride(
  metadata: TextFlagMetadata,
  draft: string,
  baseline: number | string | null,
  onOverrideChange: OnOverrideChange,
) {
  let next: number | string | undefined = draft;
  if (metadata.valueType === 'number') {
    next = draft === '' ? undefined : Number(draft);
  }
  const current = getValidOverride(metadata, getOverride(metadata.namespace, metadata.name));
  if (next === current || (typeof next === 'number' && !Number.isFinite(next))) {
    return;
  }
  if (next === undefined || next === baseline) {
    if (current === undefined) {
      return;
    }
    window.rbxFlags.delete(metadata.namespace, metadata.name);
  } else {
    window.rbxFlags.set(metadata.namespace, metadata.name, next);
  }
  onOverrideChange(metadata);
}

/**
 * Draft state for a text or number override input. The draft commits on Enter or blur, and while
 * the input is focused, changes made elsewhere never overwrite what's being typed. Escape closes the
 * panel and discards the draft.
 */
export function useTextOverrideDraft(
  metadata: TextFlagMetadata,
  flagValue: number | string | null,
  onOverrideChange: OnOverrideChange,
) {
  const override = useLocalOverride(metadata);
  const isOverridden = override !== undefined;
  const live = isOverridden ? override.toString() : formatValue(flagValue, metadata);
  // `null` while the input isn't being edited.
  const [draft, setDraft] = useState<string | null>(null);
  // The value the flag reverts to without an override. It's only observable while no override
  // masks it, so remember the last one seen; `null` until then, so nothing auto-clears.
  const baseline = useRef(isOverridden ? null : flagValue);
  useEffect(() => {
    if (!isOverridden) {
      baseline.current = flagValue;
    }
  }, [flagValue, isOverridden]);

  const commit = () => {
    if (draft !== null) {
      commitTextOverride(metadata, draft, baseline.current, onOverrideChange);
      setDraft(null);
    }
  };
  const isNumber = metadata.valueType === 'number';

  return {
    isOverridden,
    reset: () => {
      window.rbxFlags.delete(metadata.namespace, metadata.name);
      onOverrideChange(metadata);
    },
    inputProps: {
      type: isNumber ? 'number' : 'text',
      inputMode: isNumber ? ('decimal' as const) : undefined,
      step: isNumber ? 'any' : undefined,
      value: draft ?? live,
      onFocus: () => setDraft(live),
      // A number input reports text it can't parse, such as `1e`, as `''`; keep the last valid draft
      // so committing it doesn't read as a cleared input and remove the override.
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        if (!event.target.validity.badInput) {
          setDraft(event.target.value);
        }
      },
      onBlur: commit,
      onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
          event.currentTarget.blur();
        }
      },
    },
  };
}
