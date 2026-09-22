/* oxlint-disable typescript/no-unsafe-type-assertion -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { PropsWithChildren } from 'react';
import React, { forwardRef } from 'react';
import { clsx } from '@rbx/foundation-ui';

type TFlexProps = {
  id?: string;
  className?: string;
  classes?: Partial<{ root: string }>;
  flexDirection?: 'column' | 'row' | 'row-reverse' | 'column-reverse';
  flexWrap?: 'wrap' | 'wrap-reverse' | 'nowrap';
  gap?: number;
  justifyContent?:
    | 'flex-start'
    | 'flex-end'
    | 'center'
    | 'space-between'
    | 'space-around'
    | 'space-evenly';
  alignItems?: 'flex-start' | 'flex-end' | 'center' | 'stretch';
};

const flexDirectionClasses: Record<NonNullable<TFlexProps['flexDirection']>, string> = {
  column: 'flex-col',
  row: 'flex-row',
  'row-reverse': 'flex-row-reverse',
  'column-reverse': 'flex-col-reverse',
};

const flexWrapClasses: Record<NonNullable<TFlexProps['flexWrap']>, string> = {
  wrap: 'wrap',
  'wrap-reverse': '[flex-wrap:wrap-reverse]',
  nowrap: 'no-wrap',
};

const justifyContentClasses: Record<NonNullable<TFlexProps['justifyContent']>, string> = {
  'flex-start': 'justify-start',
  'flex-end': 'justify-end',
  center: 'justify-center',
  'space-between': 'justify-between',
  'space-around': 'justify-around',
  'space-evenly': 'justify-evenly',
};

const alignItemsClasses: Record<NonNullable<TFlexProps['alignItems']>, string> = {
  'flex-start': 'items-start',
  'flex-end': 'items-end',
  center: 'items-center',
  stretch: 'items-stretch',
};

export const Flex = forwardRef<HTMLDivElement, PropsWithChildren<TFlexProps>>(
  (
    {
      id,
      className,
      classes,
      flexDirection,
      flexWrap,
      justifyContent,
      alignItems,
      gap = 0,
      children,
    },
    ref,
  ) => {
    return (
      <div
        ref={ref}
        id={id}
        className={clsx(
          'flex',
          className,
          classes?.root,
          flexDirection && flexDirectionClasses[flexDirection],
          flexWrap && flexWrapClasses[flexWrap],
          alignItems && alignItemsClasses[alignItems],
          justifyContent && justifyContentClasses[justifyContent],
        )}
        style={{ gap }}>
        {children}
      </div>
    );
  },
);
Flex.displayName = 'Flex';
export default Flex;
