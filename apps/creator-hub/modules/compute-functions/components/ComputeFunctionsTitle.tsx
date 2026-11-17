import type { FC } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import useComputeFunctionsFlag from '../hooks/useComputeFunctionsFlag';

type ComputeFunctionsTitleProps = {
  page?: 'list' | 'create' | 'invocations' | 'invocationLogs';
};

const ComputeFunctionsTitle: FC<ComputeFunctionsTitleProps> = ({ page = 'list' }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { gameDetails } = useCurrentGame();
  const { isEnabled } = useComputeFunctionsFlag(gameDetails?.id);

  if (!isEnabled) {
    return null;
  }

  return (
    <h1 className='text-heading-large margin-none'>
      {page === 'create' && (
        <span>
          {tPendingTranslation(
            'Create Compute Function',
            'Page title for creating a new compute function',
            translationKey('Heading.CreateComputeFunction', TranslationNamespace.ComputeFunctions),
          )}
        </span>
      )}
      {page === 'invocations' && (
        <span>
          {tPendingTranslation(
            'Invocations',
            'Page title for the list of runs of a compute function',
            translationKey('Heading.Invocations', TranslationNamespace.ComputeFunctions),
          )}
        </span>
      )}
      {page === 'invocationLogs' && (
        <span>
          {tPendingTranslation(
            'Invocation Logs',
            'Page title for the logs written by one run of a compute function',
            translationKey('Heading.InvocationLogs', TranslationNamespace.ComputeFunctions),
          )}
        </span>
      )}
      {page === 'list' && (
        <span>
          {tPendingTranslation(
            'Compute Functions',
            'Page title for the list of compute functions in an experience',
            translationKey('Heading.ComputeFunctions', TranslationNamespace.ComputeFunctions),
          )}
        </span>
      )}
    </h1>
  );
};

export default withTranslation(ComputeFunctionsTitle, [TranslationNamespace.ComputeFunctions]);
