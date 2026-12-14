import type { PropsWithChildren } from 'react';
import { forwardRef } from 'react';
import { makeStyles } from '@rbx/ui';

const useStyles = makeStyles<{ gap: number }>()((_, { gap }) => ({
  gap: {
    gap,
  },
  flex: {
    display: 'flex',
  },
  justifyContentCenter: {
    justifyContent: 'center',
  },
  justifyContentFlexStart: {
    justifyContent: 'flex-start',
  },
  justifyContentFlexEnd: {
    justifyContent: 'flex-end',
  },
  justifyContentSpaceBetween: {
    justifyContent: 'space-between',
  },
  justifyContentSpaceAround: {
    justifyContent: 'space-around',
  },
  justifyContentSpaceEvenly: {
    justifyContent: 'space-evenly',
  },
  alignItemsCenter: {
    alignItems: 'center',
  },
  alignItemsFlexStart: {
    alignItems: 'flex-start',
  },
  alignItemsFlexEnd: {
    alignItems: 'flex-end',
  },
  flexDirectionRow: {
    flexDirection: 'row',
  },
  flexDirectionRowReverse: {
    flexDirection: 'row-reverse',
  },
  flexDirectionColumn: {
    flexDirection: 'column',
  },

  flexDirectionColumnReverse: {
    flexDirection: 'column-reverse',
  },
  flexWrapWrap: {
    flexWrap: 'wrap',
  },
  flexWrapWrapReverse: {
    flexWrap: 'wrap-reverse',
  },
  flexWrapNoWrap: {
    flexWrap: 'nowrap',
  },
}));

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

type TStyleKey = Exclude<keyof ReturnType<typeof useStyles>['classes'], 'flex' | 'gap'>;

const FLEX_DIRECTION_CLASS: Record<NonNullable<TFlexProps['flexDirection']>, TStyleKey> = {
  column: 'flexDirectionColumn',
  row: 'flexDirectionRow',
  'row-reverse': 'flexDirectionRowReverse',
  'column-reverse': 'flexDirectionColumnReverse',
};

const FLEX_WRAP_CLASS: Record<NonNullable<TFlexProps['flexWrap']>, TStyleKey> = {
  wrap: 'flexWrapWrap',
  'wrap-reverse': 'flexWrapWrapReverse',
  nowrap: 'flexWrapNoWrap',
};

const JUSTIFY_CONTENT_CLASS: Record<NonNullable<TFlexProps['justifyContent']>, TStyleKey> = {
  'flex-start': 'justifyContentFlexStart',
  'flex-end': 'justifyContentFlexEnd',
  center: 'justifyContentCenter',
  'space-between': 'justifyContentSpaceBetween',
  'space-around': 'justifyContentSpaceAround',
  'space-evenly': 'justifyContentSpaceEvenly',
};

// `stretch` is the browser default, so it has no class.
const ALIGN_ITEMS_CLASS: Record<NonNullable<TFlexProps['alignItems']>, TStyleKey | undefined> = {
  'flex-start': 'alignItemsFlexStart',
  'flex-end': 'alignItemsFlexEnd',
  center: 'alignItemsCenter',
  stretch: undefined,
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
    const {
      classes: { flex, ...styles },

      cx,
    } = useStyles({ gap });
    return (
      <div
        ref={ref}
        id={id}
        className={cx(
          flex,
          styles.gap,
          className,
          classes?.root,
          flexDirection && styles[FLEX_DIRECTION_CLASS[flexDirection]],
          flexWrap && styles[FLEX_WRAP_CLASS[flexWrap]],
          alignItems && ALIGN_ITEMS_CLASS[alignItems] && styles[ALIGN_ITEMS_CLASS[alignItems]],
          justifyContent && styles[JUSTIFY_CONTENT_CLASS[justifyContent]],
        )}>
        {children}
      </div>
    );
  },
);
Flex.displayName = 'Flex';
export default Flex;
