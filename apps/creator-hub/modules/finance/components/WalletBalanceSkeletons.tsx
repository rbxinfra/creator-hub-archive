import type { FunctionComponent } from 'react';
import { Skeleton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

/*
  Each skeleton carries the typography token of the text it stands in for, so `1lh`
  resolves to that text's line height and the card does not shift when data lands.
  Sizes go through props because the Text variant sets an inline height and width.
*/
const LINE_HEIGHT = '1lh';

export const AvailableBalanceSkeleton: FunctionComponent = () => (
  <Skeleton
    variant='Text'
    isAnimated
    width='var(--size-3000)'
    height={LINE_HEIGHT}
    className='text-heading-large'
    data-testid='available-balance-skeleton'
  />
);

type PendingBalanceSkeletonProps = {
  labelClassName: string;
};

export const PendingBalanceSkeleton: FunctionComponent<PendingBalanceSkeletonProps> = ({
  labelClassName,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <>
      <span className={`text-label-small ${labelClassName}`}>
        {tPendingTranslation(
          'Pending:',
          'Label beside the pending wallet amount placeholder while the balance loads.',
          translationKey('Label.PendingBalanceLoading', TranslationNamespace.Wallet),
        )}
      </span>
      <Skeleton
        variant='Text'
        isAnimated
        width='var(--size-1200)'
        height={LINE_HEIGHT}
        className='shrink-0 text-label-small'
        data-testid='pending-balance-skeleton'
      />
    </>
  );
};
