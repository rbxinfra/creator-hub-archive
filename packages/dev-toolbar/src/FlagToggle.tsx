import React, { type FC } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Toggle } from '@rbx/foundation-ui';
import { monoStyle, rowDividerStyle } from './inlineStyles';
import type { ToolbarFlag, ToolbarForm } from './types';

export const FlagToggle: FC<{
  flag: ToolbarFlag;
  showNamespace?: boolean;
  /** Draws a divider above the row; pass it for every row after the first. */
  divided?: boolean;
}> = ({ flag, showNamespace = false, divided = false }) => {
  const { control } = useFormContext<ToolbarForm>();

  return (
    <div
      className='flex items-center justify-between gap-large padding-y-small'
      style={divided ? rowDividerStyle : undefined}>
      <div className='flex flex-col gap-xxsmall min-width-0'>
        <span className='text-body-small content-emphasis' style={monoStyle}>
          {flag.name}
        </span>
        {showNamespace && (
          <span className='text-caption-small content-muted'>{flag.namespace}</span>
        )}
      </div>
      <Controller
        name={`flags.${flag.id}`}
        control={control}
        render={({ field }) => (
          <Toggle
            size='Small'
            placement='End'
            aria-label={flag.name}
            isChecked={field.value}
            onCheckedChange={field.onChange}
            onBlur={field.onBlur}
            ref={field.ref}
          />
        )}
      />
    </div>
  );
};
