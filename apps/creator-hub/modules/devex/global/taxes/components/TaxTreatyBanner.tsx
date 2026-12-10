import type { FunctionComponent, ReactElement } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const TaxTreatyBanner: FunctionComponent<{
  action: ReactElement | null;
  cashoutLayout?: boolean;
}> = ({ action, cashoutLayout = false }) => {
  const { ready, tPendingHtmlTranslation } = useTranslationWrapper(useTranslation());
  const message = tPendingHtmlTranslation(
    'Your tax form suggests you live in a country that has a tax treaty with the U.S. Tax treaties reduce U.S.{lineBreak}tax withholding rates on payments.',
    'Banner for users who are eligible for an advantageous tax rate',
    translationKey('Banner.TreatyEligible', TranslationNamespace.TaxDocumentation),
    undefined,
    { lineBreak: cashoutLayout ? <br /> : ' ' },
  );

  if (!ready) {
    return null;
  }

  return (
    <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
      <div className='flex flex-col items-start gap-small'>
        <span>{message}</span>
        {action}
      </div>
    </Alert>
  );
};

export default TaxTreatyBanner;
