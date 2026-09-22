import type { FunctionComponent } from 'react';
import React from 'react';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '../../constants/translationNamespaces';

// Copied from creator-hub `@modules/miscellaneous/components/PageLoading` to keep the questionnaire
// package self-contained.
const PageLoading: FunctionComponent<React.PropsWithChildren> = () => {
  const { translate } = useTranslation();

  return (
    <div className='flex grow width-full height-full min-height-[200px] items-center justify-center'>
      <ProgressCircle ariaLabel={translate('Label.Loading')} size='Large' variant='Indeterminate' />
    </div>
  );
};

export default withTranslation(PageLoading, [TranslationNamespace.CommonUIControls]);
