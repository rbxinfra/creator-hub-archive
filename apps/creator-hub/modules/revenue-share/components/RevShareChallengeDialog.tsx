// Stacks the 2SV challenge above the revenue share lifecycle dialog; see ChallengeFrameLayer.
import type { FunctionComponent } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import ChallengeFrameLayer from '@modules/miscellaneous/components/ChallengeFrameLayer';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const RevShareChallengeDialog: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  const title = tPendingTranslation(
    '2-Step Verification',
    'Accessible title for the 2-step verification challenge shown over a revenue share dialog.',
    translationKey('Label.TwoStepVerification', TranslationNamespace.RevenueShareAgreements),
  );

  return <ChallengeFrameLayer title={title} />;
};

export default RevShareChallengeDialog;
