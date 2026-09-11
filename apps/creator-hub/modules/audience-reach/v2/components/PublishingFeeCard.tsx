import { useMemo, useState, type FC } from 'react';
import {
  AudienceReachNoticeKeyEnum,
  CreatorTierEnum,
  PublishingFeeStatusEnum,
  type GetUniverseAudienceReachResponseContentMaturity,
  type GetUniverseAudienceReachResponseCreatorReach,
  type GetUniverseAudienceReachResponseRefundablePublishingFee,
} from '@rbx/client-core-content-api/v1';
import { TransactionVariantEnum } from '@rbx/client-core-content-transaction-api/v1';
import { Alert, Button, Tooltip, TooltipTrigger, Snackbar } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import CreatorType from '@modules/miscellaneous/common/enums/Creator';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { PublishingPermissionsRoute } from '../../v1/constants/audienceReachConstants';
import AllowlistSelfEnrollmentBanner from './AllowlistSelfEnrollmentBanner';
import AudienceReachExpediteUpsellBanner from './AudienceReachExpediteUpsellBanner';
import TransactionDepositDialog from './TransactionDepositDialog';

interface PublishingFeeCardProps {
  creatorReach: GetUniverseAudienceReachResponseCreatorReach;
  contentMaturity: GetUniverseAudienceReachResponseContentMaturity;
  refundablePublishingFee: GetUniverseAudienceReachResponseRefundablePublishingFee;
  expeditedPublishingFee: GetUniverseAudienceReachResponseRefundablePublishingFee;
  noticeKeys: AudienceReachNoticeKeyEnum[];
}

const PublishingFeeCard: FC<PublishingFeeCardProps> = ({
  creatorReach,
  contentMaturity,
  refundablePublishingFee,
  expeditedPublishingFee,
  noticeKeys,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  const isGroupOwned = gameDetails?.creator?.type === CreatorType.Group;
  const groupId = isGroupOwned ? (gameDetails?.creator?.id ?? undefined) : undefined;
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);

  const hasPublishingFeeDeposit = refundablePublishingFee.status === PublishingFeeStatusEnum.Paid;
  const hasExpeditedDeposit = expeditedPublishingFee.status === PublishingFeeStatusEnum.Paid;
  const isExempt = refundablePublishingFee.status === PublishingFeeStatusEnum.Exempt;
  const forceGroupFunds = refundablePublishingFee.forceGroupFunds;

  const [feeStatusText, feeDescriptionText, ctaButton] = useMemo(() => {
    if (!refundablePublishingFee.canView) {
      return [
        translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.NotAvailable'),
        translateWithNamespace(TranslationNamespace.AudienceReach, 'Description.DepositOwnerOnly'),
        null,
      ];
    }
    // Variant 2: The game has already had a deposit paid. No action is needed.
    if (hasPublishingFeeDeposit) {
      return [
        translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.Paid'),
        translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Description.PublishingFeeReturnV2',
        ),
        null,
      ];
    }
    if (refundablePublishingFee.status === PublishingFeeStatusEnum.Refunded) {
      return [
        translate('Label.Refunded'),
        translateWithNamespace(TranslationNamespace.AudienceReach, 'Description.PublishingFee'),
        null,
      ];
    }
    if (isExempt) {
      return [
        translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.Exempt'),
        hasExpeditedDeposit
          ? translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.NoPaymentWithExpedited',
            )
          : translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Description.PublishingFeeNotApplicable',
            ),
        <Button
          as='a'
          key='cta'
          href={PublishingPermissionsRoute}
          variant='Standard'
          size='Small'
          className='width-2100'>
          {translateWithNamespace(TranslationNamespace.AudienceReach, 'Action.ViewDetails')}
        </Button>,
      ];
    }
    // Variant 4: There is no deposit for this game and the user has the permission level to
    // pay for it. Pay always uses Emphasis; the upsell banner is still gated on being
    // published and above the engagement threshold.
    const paymentButton = (
      <Button
        key='cta'
        variant='Emphasis'
        size='Small'
        onClick={() => setIsDialogOpen(true)}
        isDisabled={hasPublishingFeeDeposit || !refundablePublishingFee.canPay}
        className='width-2100'>
        {translateWithNamespace(TranslationNamespace.AudienceReach, 'Action.Pay')}
      </Button>
    );
    // Tooltip is only for the insufficient permissions case, already having a payment is covered elsewhere in
    // the copy.
    const disabledPaymentButtonWithTooltip = (
      <Tooltip
        position='top-center'
        title={translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Label.InsufficientPermission',
        )}
        description={translateWithNamespace(
          TranslationNamespace.AudienceReach,
          'Tooltip.InsufficientPermissionsPublishingFee',
        )}>
        <TooltipTrigger asChild>{paymentButton}</TooltipTrigger>
      </Tooltip>
    );
    return [
      translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.NotSubmitted'),
      translateWithNamespace(TranslationNamespace.AudienceReach, 'Description.PublishingFee'),
      refundablePublishingFee.canPay ? paymentButton : disabledPaymentButtonWithTooltip,
    ];
  }, [
    refundablePublishingFee,
    hasPublishingFeeDeposit,
    isExempt,
    translate,
    translateWithNamespace,
    hasExpeditedDeposit,
  ]);

  const paymentModalBody = (
    <p className='text-body-medium margin-none'>
      {translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Description.PublishingFeeDialogV2',
      )}
    </p>
  );

  return (
    <div className='flex flex-col gap-xlarge padding-large radius-medium stroke-standard stroke-emphasis'>
      {noticeKeys.includes(AudienceReachNoticeKeyEnum.AllowlistSelfEnrollment) ? (
        <AllowlistSelfEnrollmentBanner
          universeId={universeId}
          openSuccessSnackbar={setSnackbarMessage}
        />
      ) : noticeKeys.includes(AudienceReachNoticeKeyEnum.ExpeditedUpsell) ? (
        <AudienceReachExpediteUpsellBanner
          universeId={universeId}
          isAccountAllAgesTier={creatorReach.creatorTier === CreatorTierEnum.Everyone}
          isRated={!contentMaturity.isUnrated}
          expeditedPublishingFee={expeditedPublishingFee}
          noticeKeys={noticeKeys}
          openSuccessSnackbar={setSnackbarMessage}
          groupId={groupId}
        />
      ) : null}
      {noticeKeys.includes(AudienceReachNoticeKeyEnum.PublishingFeeUpsell) &&
        refundablePublishingFee.amount != null && (
          <Alert variant='Feedback' severity='Warning' hasCloseAffordance={false}>
            <div className='flex min-width-0 items-center gap-xsmall'>
              <span className='text-label-medium'>
                {translateWithNamespace(
                  TranslationNamespace.AudienceReach,
                  'Heading.ExpandYourReach',
                )}
              </span>
              {translateWithNamespace(
                TranslationNamespace.PublicPublish,
                'Description.ExpandYourReach',
                {
                  number: refundablePublishingFee.amount.toString(),
                },
              )}
            </div>
          </Alert>
        )}
      <div>
        <div className='flex items-center'>
          <div className='flex flex-col gap-xsmall grow-1 shrink-1'>
            <span className='text-body-medium content-system-neutral'>
              {translateWithNamespace(
                TranslationNamespace.AudienceReach,
                'Label.RefundablePublishingFee',
              )}
            </span>
            <span className='text-title-large'>
              <span>{feeStatusText}</span>
            </span>
          </div>
          <div className='grow-0 shrink-0'>{ctaButton}</div>
        </div>
        <div className='grow-0 shrink-0 width-full content-system-neutral'>
          <p className='text-body-medium margin-none padding-top-small'>{feeDescriptionText}</p>
        </div>
      </div>
      {refundablePublishingFee.amount != null && (
        <TransactionDepositDialog
          universeId={universeId}
          variant={TransactionVariantEnum.PublishFee}
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          openSuccessSnackbar={setSnackbarMessage}
          modalHeading={translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Label.RefundablePublishingFee',
          )}
          modalBody={paymentModalBody}
          fee={refundablePublishingFee.amount}
          groupId={groupId}
          forceGroupFunds={forceGroupFunds}
        />
      )}
      {snackbarMessage !== null ? (
        <Snackbar
          title={snackbarMessage}
          autoDismissDurationMs={3000}
          shouldAutoDismiss
          onClose={() => setSnackbarMessage(null)}
        />
      ) : null}
    </div>
  );
};

export default PublishingFeeCard;
