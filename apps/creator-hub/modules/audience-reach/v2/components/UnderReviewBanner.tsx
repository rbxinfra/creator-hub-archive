import type { FC } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const UnderReviewBanner: FC = () => {
  const { translateWithNamespace } = useTranslation();

  return (
    <Alert variant='Feedback' severity='Success' hasCloseAffordance={false}>
      <div className='flex min-width-0 items-center gap-xsmall'>
        <span className='text-label-medium'>
          {translateWithNamespace(TranslationNamespace.AudienceReach, 'Heading.PendingFinalReview')}
        </span>
        <span>
          {translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Description.PendingFinalReview',
          )}
        </span>
      </div>
    </Alert>
  );
};

export default UnderReviewBanner;
