import type { FC } from 'react';
import {
  PublishingFeeStatusEnum,
  type GetUniverseAudienceReachResponseRefundablePublishingFee,
} from '@rbx/client-core-content-api/v1';
import { TransactionVariantEnum } from '@rbx/client-core-content-transaction-api/v1';
import { useLocalization, useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ExpeditedIneligibleDialog from '../../v1/components/ExpeditedIneligibleDialog';
import TransactionDepositDialog from './TransactionDepositDialog';
import TransactionRefundDialog from './TransactionRefundDialog';

// Only the fields the dialog reads, so both the client response and the publishing flow's copy fit.
type TExpeditedPublishingFee = Pick<
  GetUniverseAudienceReachResponseRefundablePublishingFee,
  'amount' | 'refundPeriodDays' | 'forceGroupFunds'
> & { status: PublishingFeeStatusEnum };

interface ExpeditedReviewDialogProps {
  universeId: number;
  isAccountAllAgesTier: boolean;
  isRated: boolean;
  expeditedPublishingFee: TExpeditedPublishingFee;
  thresholdTrigger: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  openSuccessSnackbar?: (message: string) => void;
  groupId?: number;
}

/**
 * Refunds a paid expedited review fee, takes payment when the experience can be expedited, or
 * explains which requirements are still missing.
 */
const ExpeditedReviewDialog: FC<ExpeditedReviewDialogProps> = ({
  universeId,
  isAccountAllAgesTier,
  isRated,
  expeditedPublishingFee,
  thresholdTrigger,
  open,
  onOpenChange,
  openSuccessSnackbar,
  groupId,
}) => {
  const { translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();
  const expeditedReviewFee = expeditedPublishingFee.amount ?? null;
  const expeditedReviewFeeRefundPeriodDays = expeditedPublishingFee.refundPeriodDays;

  if (expeditedPublishingFee.status === PublishingFeeStatusEnum.Paid) {
    return (
      <TransactionRefundDialog
        universeId={universeId}
        amount={expeditedReviewFee ?? 0}
        open={open}
        onOpenChange={onOpenChange}
        openSuccessSnackbar={openSuccessSnackbar}
      />
    );
  }

  if (isRated && isAccountAllAgesTier) {
    return (
      <TransactionDepositDialog
        universeId={universeId}
        variant={TransactionVariantEnum.Expedited}
        open={open}
        onOpenChange={onOpenChange}
        openSuccessSnackbar={openSuccessSnackbar}
        modalHeading={translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Heading.ExpeditedReviewModal',
        )}
        modalBody={
          <>
            <p className='text-body-medium margin-none'>
              {translateWithNamespace(
                TranslationNamespace.AudienceReach,
                'Description.ExpeditedReviewModal1Count',
                { count: thresholdTrigger.toLocaleString(locale ?? 'en-us') },
              )}
            </p>
            <p className='text-body-medium margin-none'>
              {translateWithNamespace(
                TranslationNamespace.AudienceReach,
                'Description.ExpeditedReviewModal2',
                { number: String(expeditedReviewFeeRefundPeriodDays ?? 0) },
              )}
            </p>
          </>
        }
        fee={expeditedReviewFee}
        groupId={groupId}
        forceGroupFunds={expeditedPublishingFee.forceGroupFunds}
      />
    );
  }

  return (
    <ExpeditedIneligibleDialog
      open={open}
      onOpenChange={onOpenChange}
      universeId={universeId}
      isRated={isRated}
      isAccountAllAgesTier={isAccountAllAgesTier}
    />
  );
};

export default ExpeditedReviewDialog;
