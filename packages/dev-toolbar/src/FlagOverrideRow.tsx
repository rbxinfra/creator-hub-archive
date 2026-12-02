import React, { type FC } from 'react';
import type { TFlagItem, TFlagMetadata } from '@rbx/flags/overrides';
import { IconButton, SegmentedControl, TextInput } from '@rbx/foundation-ui';
import { useFlagValue, useLocalOverride } from './flagHooks';
import {
  formatValue,
  isBooleanFlagItem,
  isTextFlagItem,
  type OnOverrideChange,
  type TextFlagMetadata,
} from './flagItems';
import { monoStyle } from './inlineStyles';
import { labels } from './labels';
import { formatLabel } from './status';
import type { FlagContexts } from './types';
import { useTextOverrideDraft } from './useTextOverrideDraft';

type RowProps = {
  item: TFlagItem;
  contexts?: FlagContexts;
  onOverrideChange: OnOverrideChange;
  /** Draws a divider above the row; pass it for every row after the first. */
  divided?: boolean;
};

const BooleanOverride: FC<{
  metadata: TFlagMetadata<boolean, 'boolean'>;
  onOverrideChange: OnOverrideChange;
}> = ({ metadata, onOverrideChange }) => {
  const override = useLocalOverride(metadata);
  // Auto clears the override; On and Off set it to `true` or `false`.
  return (
    <SegmentedControl
      size='XSmall'
      aria-label={formatLabel(labels.overrideFlag, { name: metadata.name })}
      value={override === undefined ? 'auto' : override.toString()}
      onValueChange={(next) => {
        if (next === 'auto') {
          window.rbxFlags.delete(metadata.namespace, metadata.name);
        } else {
          window.rbxFlags.set(metadata.namespace, metadata.name, next === 'true');
        }
        onOverrideChange(metadata);
      }}
      items={[
        { value: 'auto', label: labels.overrideAuto },
        { value: 'true', label: labels.overrideOn },
        { value: 'false', label: labels.overrideOff },
      ]}
    />
  );
};

const TextOverride: FC<{
  metadata: TextFlagMetadata;
  flagValue: unknown;
  onOverrideChange: OnOverrideChange;
}> = ({ metadata, flagValue, onOverrideChange }) => {
  const { inputProps, isOverridden, reset } = useTextOverrideDraft(
    metadata,
    typeof flagValue === 'number' || typeof flagValue === 'string' ? flagValue : null,
    onOverrideChange,
  );
  return (
    <span className='flex items-center gap-xsmall'>
      <TextInput
        size='XSmall'
        {...inputProps}
        aria-label={formatLabel(labels.overrideFlag, { name: metadata.name })}
      />
      {isOverridden && (
        <IconButton
          size='XSmall'
          variant='Utility'
          icon='icon-regular-arrow-spin-counter-clockwise'
          ariaLabel={formatLabel(labels.resetOverride, { name: metadata.name })}
          onClick={reset}
        />
      )}
    </span>
  );
};

/** One flag: its evaluated value on this page and an override control for its type. */
export const FlagOverrideRow: FC<RowProps> = ({
  item,
  contexts,
  onOverrideChange,
  divided = false,
}) => {
  const value = useFlagValue(item, contexts);
  const { metadata } = item;

  return (
    <div
      className={`flex items-center justify-between gap-medium padding-y-small ${divided ? 'stroke-muted [border-top-style:solid] [border-top-width:var(--stroke-thin)]' : ''}`}>
      <div className='flex flex-col gap-xxsmall min-width-0'>
        <span className='text-body-small content-emphasis' style={monoStyle}>
          {metadata.name}
        </span>
        <span className='text-caption-small content-muted'>
          {formatLabel(labels.currentValue, { value: formatValue(value, metadata) })}
        </span>
      </div>
      {isBooleanFlagItem(item) && (
        <BooleanOverride metadata={item.metadata} onOverrideChange={onOverrideChange} />
      )}
      {isTextFlagItem(item) && (
        <TextOverride
          metadata={item.metadata}
          flagValue={value}
          onOverrideChange={onOverrideChange}
        />
      )}
    </div>
  );
};
