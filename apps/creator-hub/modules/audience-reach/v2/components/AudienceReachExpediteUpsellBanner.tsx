import { useState, type FC } from 'react';
import {
  AudienceReachNoticeKeyEnum,
  PublishingFeeStatusEnum,
  type GetUniverseAudienceReachResponseRefundablePublishingFee,
} from '@rbx/client-core-content-api/v1';
import { Alert } from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { SelectReviewDocsLink } from '../../v1/constants/audienceReachConstants';
import ExpeditedReviewDialog from './ExpeditedReviewDialog';

interface AudienceReachExpediteUpsellBannerProps {
  universeId: number;
  isAccountAllAgesTier: boolean;
  isRated: boolean;
  expeditedPublishingFee: GetUniverseAudienceReachResponseRefundablePublishingFee;
  noticeKeys: AudienceReachNoticeKeyEnum[];
  openSuccessSnackbar?: (message: string) => void;
  groupId?: number;
}

const AudienceReachExpediteUpsellBanner: FC<AudienceReachExpediteUpsellBannerProps> = ({
  universeId,
  isAccountAllAgesTier,
  isRated,
  expeditedPublishingFee,
  noticeKeys,
  openSuccessSnackbar,
  groupId,
}) => {
  const { locale } = useLocalization();
  const { translateWithNamespace } = useTranslation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const numberFormatter = new Intl.NumberFormat(locale ?? 'en-us');
  const hasDeposit = expeditedPublishingFee.status === PublishingFeeStatusEnum.Paid;
  if (
    !noticeKeys.includes(AudienceReachNoticeKeyEnum.ExpeditedUpsell) ||
    (!hasDeposit && !expeditedPublishingFee.canPay)
  ) {
    return null;
  }

  const expeditedReviewFee = expeditedPublishingFee.amount ?? null;
  const refundEligibleTime = expeditedPublishingFee.refundAvailableAt
    ? new Date(expeditedPublishingFee.refundAvailableAt)
    : null;
  const refundIsAvailable = Boolean(refundEligibleTime && refundEligibleTime < new Date());

  let bannerDescription;
  if (hasDeposit) {
    if (refundEligibleTime && !refundIsAvailable) {
      bannerDescription = translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Description.RefundAvailableOnDate',
        {
          date: refundEligibleTime.toLocaleString(locale ?? 'en-us', {
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
          }),
        },
      );
    } else {
      bannerDescription = translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Description.RefundAvailable',
      );
    }
  } else {
    bannerDescription = translateWithNamespace(
      TranslationNamespace.AudienceReach,
      'Description.ExpeditedReviewBanner',
      { number: numberFormatter.format(expeditedReviewFee ?? 0) },
    );
  }

  return (
    <>
      <Alert
        variant='Feedback'
        severity='Info'
        hasCloseAffordance={false}
        primaryActionLabel={
          hasDeposit
            ? refundIsAvailable
              ? translateWithNamespace(TranslationNamespace.AudienceReach, 'Action.RequestRefund')
              : undefined
            : translateWithNamespace(TranslationNamespace.AudienceReach, 'Action.Pay')
        }
        onPrimaryAction={!hasDeposit || refundIsAvailable ? () => setIsDialogOpen(true) : undefined}
        secondaryActionLabel={
          hasDeposit
            ? undefined
            : translateWithNamespace(TranslationNamespace.AudienceReach, 'Action.ViewDetails')
        }
        secondaryActionHref={hasDeposit ? undefined : SelectReviewDocsLink}>
        <div className='flex min-width-0 items-center gap-xsmall'>
          <span className='text-label-medium'>
            {hasDeposit
              ? translateWithNamespace(
                  TranslationNamespace.AudienceReach,
                  'Heading.EnrolledForExpeditedReview',
                )
              : translateWithNamespace(
                  TranslationNamespace.AudienceReach,
                  'Heading.ExpeditedReviewBanner',
                )}
          </span>
          <span>{bannerDescription}</span>
        </div>
      </Alert>
      <ExpeditedReviewDialog
        universeId={universeId}
        isAccountAllAgesTier={isAccountAllAgesTier}
        isRated={isRated}
        expeditedPublishingFee={expeditedPublishingFee}
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        openSuccessSnackbar={openSuccessSnackbar}
        groupId={groupId}
      />
    </>
  );
};

export default AudienceReachExpediteUpsellBanner;
