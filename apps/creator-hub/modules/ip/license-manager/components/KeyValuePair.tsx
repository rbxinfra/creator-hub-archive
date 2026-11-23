import React from 'react';
import { InfoOutlinedIcon, makeStyles, Tooltip } from '@rbx/ui';

const useKeyValuePairStyles = makeStyles()((theme) => ({
  list: {
    margin: 0, // reset margin
    '& > div + div': {
      marginTop: 12,
    },
    dd: {
      marginTop: 4,
    },
  },
  largeItemSpacing: {
    '& > div + div': {
      marginTop: 16,
    },
  },
  tooltipContainer: {
    alignItems: 'center',
    display: 'flex',
    flexDirection: 'row',
  },
  icon: {
    color: theme.palette.content.muted,
    paddingLeft: 5,
  },
}));

/**
 * A container for key-value pairs.
 * Intended to be used with`KeyValuePair`s as direct children
 */
export const KeyValuePairContainer = ({
  children,
  itemSpacing = 'default',
}: {
  children: React.ReactNode;
  itemSpacing?: 'default' | 'large';
}) => {
  const { classes, cx } = useKeyValuePairStyles();
  return (
    <dl className={cx(classes.list, itemSpacing === 'large' && classes.largeItemSpacing)}>
      {children}
    </dl>
  );
};

/**
 * A key-value pair.
 * Intended to be used within a `KeyValuePairContainer`
 */
export const KeyValuePair = ({
  label,
  value,
  tooltipText,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  tooltipText?: string;
}) => {
  const { classes, cx } = useKeyValuePairStyles();

  return (
    <div>
      <dt
        className={cx(
          'text-title-large content-emphasis margin-none',
          tooltipText && classes.tooltipContainer,
        )}>
        <span>{label}</span>
        {tooltipText && (
          <Tooltip arrow placement='right' title={tooltipText}>
            <InfoOutlinedIcon fontSize='medium' className={classes.icon} data-testid='info-icon' />
          </Tooltip>
        )}
      </dt>
      <dd className='text-body-large content-default margin-none [&_*]:!content-default'>
        {value}
      </dd>
    </div>
  );
};
