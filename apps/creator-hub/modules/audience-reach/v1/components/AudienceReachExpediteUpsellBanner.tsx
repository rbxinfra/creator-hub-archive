import { useCallback, useState, type FC, type ReactNode } from 'react';
import { TransactionVariantEnum } from '@rbx/client-core-content-transaction-api/v1';
import { Alert } from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useUniversePermissions } from '@modules/react-query/organizations';
import { SelectReviewDocsLink } from '../constants/audienceReachConstants';
import {
  useAllowlistSelfEnrollmentEligibility,
  useEnrollAllowlistSelfEnrollment,
} from '../hooks/useAllowlistSelfEnrollment';
import { useContentRatingDetails } from '../hooks/useContentRatingDetails';
import { useCoreContentTransactionMetadata } from '../hooks/useCoreContentTransactionMetadata';
import { useCoreContentTransactionStatus } from '../hooks/useCoreContentTransactionStatus';
import ExpeditedIneligibleDialog from './ExpeditedIneligibleDialog';
import TransactionDepositDialog from './TransactionDepositDialog';
import TransactionRefundDialog from './TransactionRefundDialog';

const MillisPerDay = 24 * 60 * 60 * 1000;

interface AudienceReachExpediteUpsellBannerProps {
  universeId: number;
  isAccountAllAgesTier: boolean;
  openSuccessSnackbar?: (message: string) => void;
  groupId?: number;
  forceGroupFunds?: boolean;
}

const AudienceReachExpediteUpsellBanner: FC<AudienceReachExpediteUpsellBannerProps> = ({
  universeId,
  isAccountAllAgesTier,
  openSuccessSnackbar,
  groupId,
  forceGroupFunds = false,
}) => {
  const { locale } = useLocalization();
  const { translateWithNamespace } = useTranslation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const numberFormatter = new Intl.NumberFormat(locale ?? 'en-us');
  const { data: contentRating } = useContentRatingDetails(universeId);
  const { data: metadata, isLoading: isMetadataLoading } = useCoreContentTransactionMetadata();
  const { data: expeditedTransactionStatus } = useCoreContentTransactionStatus(
    universeId,
    TransactionVariantEnum.Expedited,
  );
  // Unknown / loading eligibility is treated as not eligible so the pay path can render immediately.
  const { data: selfEnrollmentEligibility } = useAllowlistSelfEnrollmentEligibility(universeId);
  const {
    mutateAsync: enrollSelfEnrollment,
    isPending: isEnrolling,
    isError: isEnrollError,
  } = useEnrollAllowlistSelfEnrollment(universeId);
  const { userCanViewAnalyticsForUniverse, isPending: isPendingAnalyticsPermissions } =
    useAnalyticsExperiencePermissions(universeId);
  const { data: universePermissions, isPending: isPendingUniversePermissions } =
    useUniversePermissions(universeId);

  const isRated = !contentRating?.isUnrated;
  const isSelfEnrollmentEligible = selfEnrollmentEligibility?.isEligible === true;
  const canSubmitSelfEnrollment =
    userCanViewAnalyticsForUniverse || universePermissions?.publish === true;

  const onSubmitSelfEnrollment = useCallback(() => {
    if (isEnrolling) {
      return;
    }
    enrollSelfEnrollment()
      .then(() => {
        openSuccessSnackbar?.(
          translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Message.SelfEnrollmentSuccess',
          ),
        );
      })
      .catch(() => {
        // Error UI is rendered from isEnrollError below.
      });
  }, [enrollSelfEnrollment, isEnrolling, openSuccessSnackbar, translateWithNamespace]);

  // Transaction status isn't done loading, so don't show a banner.
  if (
    !expeditedTransactionStatus ||
    !metadata ||
    isMetadataLoading ||
    isPendingAnalyticsPermissions ||
    isPendingUniversePermissions
  ) {
    return null;
  }

  const { expeditedReviewFee, expeditedReviewFeeRefundPeriodDays } = metadata;
  const hasDeposit = expeditedTransactionStatus.hasDeposit;

  const refundEligibleTime = expeditedTransactionStatus.createdTime
    ? new Date(
        Number(expeditedTransactionStatus.createdTime.seconds) * 1000 +
          expeditedReviewFeeRefundPeriodDays * MillisPerDay,
      )
    : null;
  const refundIsAvailable = Boolean(refundEligibleTime && refundEligibleTime < new Date());

  // Paid deposit path stays on the refund messaging; free self-enrollment replaces the pay upsell.
  const showSelfEnrollmentUpsell = isSelfEnrollmentEligible && !hasDeposit;

  let bannerTitle: string;
  let bannerDescription: string;
  if (hasDeposit) {
    // Title follows deposit status; description needs createdTime for the refund-window date.
    bannerTitle = translateWithNamespace(
      TranslationNamespace.AudienceReach,
      'Heading.EnrolledForExpeditedReview',
    );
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
  } else if (showSelfEnrollmentUpsell) {
    bannerTitle = translateWithNamespace(
      TranslationNamespace.AudienceReach,
      'Heading.EnrollForExpeditedOptional',
    );
    bannerDescription = translateWithNamespace(
      TranslationNamespace.AudienceReach,
      'Description.EnrollForExpeditedReview',
    );
  } else {
    bannerTitle = translateWithNamespace(
      TranslationNamespace.AudienceReach,
      'Heading.ExpeditedReviewBanner',
    );
    bannerDescription = translateWithNamespace(
      TranslationNamespace.AudienceReach,
      'Description.ExpeditedReviewBanner',
      { number: numberFormatter.format(expeditedReviewFee) },
    );
  }

  const expeditedDialogBody = (
    <>
      <p className='text-body-medium margin-none'>
        {translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.ExpeditedReviewModal1',
          { number: expeditedReviewFeeRefundPeriodDays.toString() },
        )}
      </p>
      <p className='text-body-medium margin-none'>
        {translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.ExpeditedReviewModal2',
          { number: expeditedReviewFeeRefundPeriodDays.toString() },
        )}
      </p>
    </>
  );

  let ctaDialog: ReactNode = null;
  if (!showSelfEnrollmentUpsell) {
    if (hasDeposit) {
      ctaDialog = (
        <TransactionRefundDialog
          universeId={universeId}
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          openSuccessSnackbar={openSuccessSnackbar}
        />
      );
    } else if (isRated && isAccountAllAgesTier) {
      ctaDialog = (
        <TransactionDepositDialog
          universeId={universeId}
          variant={TransactionVariantEnum.Expedited}
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          openSuccessSnackbar={openSuccessSnackbar}
          modalHeading={translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Heading.ExpeditedReviewModal',
          )}
          modalBody={expeditedDialogBody}
          fee={expeditedReviewFee}
          groupId={groupId}
          forceGroupFunds={forceGroupFunds}
        />
      );
    } else {
      ctaDialog = (
        <ExpeditedIneligibleDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          universeId={universeId}
          isRated={isRated}
          isAccountAllAgesTier={isAccountAllAgesTier}
        />
      );
    }
  }

  let primaryActionLabel: string | undefined;
  let onPrimaryAction: (() => void) | undefined;
  let secondaryActionLabel: string | undefined;
  let secondaryActionHref: string | undefined;

  if (showSelfEnrollmentUpsell) {
    if (canSubmitSelfEnrollment) {
      primaryActionLabel = translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Action.Submit',
      );
      // Keep the handler mounted while pending so the button stays clickable-looking but no-ops.
      onPrimaryAction = onSubmitSelfEnrollment;
    }
  } else if (hasDeposit) {
    if (refundIsAvailable) {
      primaryActionLabel = translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Action.RequestRefund',
      );
      onPrimaryAction = () => setIsDialogOpen(true);
    }
  } else {
    primaryActionLabel = translateWithNamespace(TranslationNamespace.AudienceReach, 'Action.Pay');
    onPrimaryAction = () => setIsDialogOpen(true);
    secondaryActionLabel = translateWithNamespace(
      TranslationNamespace.AudienceReach,
      'Action.ViewDetails',
    );
    secondaryActionHref = SelectReviewDocsLink;
  }

  return (
    <>
      <Alert
        variant='Feedback'
        severity={isEnrollError ? 'Error' : 'Info'}
        hasCloseAffordance={false}
        primaryActionLabel={primaryActionLabel}
        onPrimaryAction={onPrimaryAction}
        secondaryActionLabel={secondaryActionLabel}
        secondaryActionHref={secondaryActionHref}>
        <div className='flex min-width-0 flex-col gap-xsmall'>
          <div className='flex min-width-0 items-center gap-xsmall'>
            <span className='text-label-medium'>{bannerTitle}</span>
            <span>{bannerDescription}</span>
          </div>
          {isEnrollError ? (
            <span>
              {translateWithNamespace(
                TranslationNamespace.AudienceReach,
                'Message.SelfEnrollmentFailed',
              )}
            </span>
          ) : null}
        </div>
      </Alert>
      {ctaDialog}
    </>
  );
};

export default AudienceReachExpediteUpsellBanner;
