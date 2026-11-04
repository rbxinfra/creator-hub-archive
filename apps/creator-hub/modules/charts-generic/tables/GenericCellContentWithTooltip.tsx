import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icon as FoundationIcon, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { Flex } from '@modules/miscellaneous/components';
import cellAlignmentToJustifyContent from './cells/cellAlignmentToJustifyContent';
import type { TableCellAlignment } from './GenericTableCell.styles';

// Existing callers may supply a WebBlox icon until their own migration.
type CustomTooltipIcon = FunctionComponent<{ fontSize?: 'small' }>;

type TGenericTableCellWithTooltipProps = {
  content: string;
  tooltip?: string;
  Icon?: CustomTooltipIcon;
  align?: TableCellAlignment;
};

const TouchTooltipDurationMs = 3000;

const GenericCellContentWithTooltip: FunctionComponent<TGenericTableCellWithTooltipProps> = ({
  content,
  tooltip,
  Icon,
  align = 'inherit',
}) => {
  const [open, setOpen] = useState(false);
  const touching = useRef(false);
  const touchTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(touchTimeout.current), []);

  const onOpenChange = useCallback((nextOpen: boolean) => {
    // Touch-generated clicks must not shorten the touch leave delay.
    if (!touching.current) {
      setOpen(nextOpen);
    }
  }, []);

  return (
    <Flex justifyContent={cellAlignmentToJustifyContent(align)} className='gap-xxsmall'>
      <span className='text-align-y-top text-label-medium ![font-weight:var(--font-weight-700)]'>
        {content}
      </span>
      {tooltip ? (
        <Tooltip
          title={tooltip}
          contentClassName='max-width-[min(300px,var(--radix-tooltip-content-available-width))] [&>div]:[overflow-wrap:anywhere] [&_.text-caption-medium]:text-label-medium [&_.text-caption-medium]:![font-weight:var(--font-weight-700)]'
          position='right-center'
          hasBeak={false}
          open={open}
          onOpenChange={onOpenChange}
          delayDurationMs={100}>
          <TooltipTrigger asChild>
            <span
              className='flex items-center'
              onTouchStart={() => {
                clearTimeout(touchTimeout.current);
                touching.current = true;
                setOpen(true);
              }}
              onTouchEnd={() => {
                touchTimeout.current = setTimeout(() => {
                  touching.current = false;
                  setOpen(false);
                }, TouchTooltipDurationMs);
              }}>
              {Icon ? (
                <Icon fontSize='small' />
              ) : (
                <FoundationIcon name='icon-regular-circle-i' size='Small' />
              )}
            </span>
          </TooltipTrigger>
        </Tooltip>
      ) : null}
    </Flex>
  );
};
export default GenericCellContentWithTooltip;
