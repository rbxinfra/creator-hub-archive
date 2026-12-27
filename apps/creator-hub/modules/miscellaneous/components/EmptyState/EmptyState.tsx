import React from 'react';
import type { TIconProps } from '@rbx/foundation-ui';
import { Icon } from '@rbx/foundation-ui';
import { Typography, makeStyles } from '@rbx/ui';
import { Flex } from '../Flex';
import ThemedImage from '../ThemedImage';
import emptyStateIllustrations from './emptyStateIllustrations';
import legacySpotIllustrations from './legacyAssetConstants';

const useStyles = makeStyles()(() => ({
  smallContainer: {
    margin: '48px 0',
    padding: '0 24px',
    width: '100%',
  },
  largeContainer: {
    margin: '100px 0',
    width: '100%',
  },
  smallText: {
    gap: 6,
    maxWidth: 510,
    marginBottom: 16,
  },
  largeText: {
    gap: 6,
    maxWidth: 480,
    marginBottom: 24,
  },
  // An icon is smaller than an illustration, so the state takes less room around it.
  iconContainer: {
    margin: '64px 0',
    padding: '0 24px',
    width: '100%',
    gap: 16,
  },
  iconText: {
    gap: 4,
    maxWidth: 640,
    marginBottom: 0,
  },
  icon: {
    display: 'inline-flex',
    transform: 'rotate(-8deg)',
  },
}));

type TEmptyStateIllustration = keyof typeof emptyStateIllustrations;
type TLegacyIllustrationKey<T extends 'small' | 'large'> =
  keyof (typeof legacySpotIllustrations)[T];
type TLegacyEmptyStateIllustration =
  | TLegacyIllustrationKey<'small'>
  | TLegacyIllustrationKey<'large'>;
export type EmptyStateIllustrationKey = TEmptyStateIllustration | TLegacyEmptyStateIllustration;

// Looked up by any key: a legacy key isn't in the new set, and a key may exist in only one legacy size.
const illustrationsByKey: Partial<
  Record<EmptyStateIllustrationKey, (typeof emptyStateIllustrations)[TEmptyStateIllustration]>
> = emptyStateIllustrations;
const legacyIllustrationsBySize: Record<
  'small' | 'large',
  Partial<Record<EmptyStateIllustrationKey, string>>
> = legacySpotIllustrations;

export type TEmptyState = {
  title: string;
  description?: React.ReactNode;
  // legacy size prop used only for legacy illustrations, only for backwards compatibility
  size?: 'small' | 'large';
  illustration?: EmptyStateIllustrationKey;
  // A Foundation icon shown instead of the illustration, for a compact state inside a page section.
  icon?: TIconProps['name'];
  children?: React.ReactNode;
};

export const EmptyStateIllustration = ({
  illustration,
  size = 'large',
}: {
  illustration?: EmptyStateIllustrationKey;
  // legacy size prop used only for legacy illustrations, only for backwards compatibility
  size?: 'small' | 'large';
}) => {
  const illustrationSrc = illustration && illustrationsByKey[illustration];
  if (illustrationSrc) {
    return (
      <ThemedImage
        lightSrc={illustrationSrc.light}
        darkSrc={illustrationSrc.dark}
        alt={illustration}
      />
    );
  }

  const legacyIllustrationsSrc = illustration
    ? legacyIllustrationsBySize[size][illustration]
    : null;
  return (
    legacyIllustrationsSrc && (
      <img
        height={size === 'large' ? 240 : 96}
        width={size === 'large' ? 320 : 96}
        src={legacyIllustrationsSrc}
        alt={illustration}
      />
    )
  );
};

const EmptyState = ({
  children,
  title,
  description,
  size = 'large',
  illustration,
  icon,
}: TEmptyState) => {
  const {
    classes: {
      smallContainer,
      largeContainer,
      smallText,
      largeText,
      iconContainer,
      iconText,
      icon: iconClassName,
    },

    cx,
  } = useStyles();
  return (
    <Flex
      classes={{
        root: cx({
          [iconContainer]: !!icon,
          [smallContainer]: !icon && size === 'small',
          [largeContainer]: !icon && size === 'large',
        }),
      }}
      flexDirection='column'
      alignItems='center'>
      {icon ? (
        <span aria-hidden='true' className={cx('content-muted', iconClassName)}>
          <Icon name={icon} size='XXLarge' />
        </span>
      ) : (
        <EmptyStateIllustration illustration={illustration} size={size} />
      )}
      <Flex
        classes={{
          root: cx({
            [iconText]: !!icon,
            [smallText]: !icon && size === 'small',
            [largeText]: !icon && size === 'large',
          }),
        }}
        flexDirection='column'
        alignItems='center'>
        <Typography textAlign='center' variant='h4' color='primary'>
          {title}
        </Typography>
        {description && (
          <Typography textAlign='center' color='secondary'>
            {description}
          </Typography>
        )}
      </Flex>
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- callers pass elements; a wrapper would change every empty state's DOM */}
      {children}
    </Flex>
  );
};
EmptyState.displayName = 'EmptyState';
export default EmptyState;
