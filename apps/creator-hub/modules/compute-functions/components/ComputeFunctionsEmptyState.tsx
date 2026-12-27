import type { FC } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const ComputeFunctionsEmptyState: FC = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <div className='flex flex-col items-center gap-small padding-xxlarge radius-large stroke-thin stroke-default text-align-x-center'>
      <h2 className='text-heading-small margin-none'>
        {tPendingTranslation(
          'No compute functions yet',
          'Heading shown when the experience has no compute functions',
          translationKey('Heading.EmptyState', TranslationNamespace.ComputeFunctions),
        )}
      </h2>
      <p className='text-body-medium content-muted margin-none'>
        {tPendingTranslation(
          'Compute functions run Luau code on Roblox servers in response to queue messages. Create one to get started.',
          'Description shown when the experience has no compute functions',
          translationKey('Description.EmptyState', TranslationNamespace.ComputeFunctions),
        )}
      </p>
    </div>
  );
};

export default ComputeFunctionsEmptyState;
