import { useCallback, useEffect, useMemo, useRef, useState, type FC } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { CreatorEligibilityEnum, CreatorTierEnum } from '@rbx/client-core-content-api/v1';
import { TransactionVariantEnum } from '@rbx/client-core-content-transaction-api/v1';
import {
  refreshVerificationStatus,
  type TPublishingAudienceReachProps,
} from '@rbx/creator-publishing/Publishing';
import { Button, Dialog, DialogContent, DialogTitle, Snackbar } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getAccountSecurityUrl } from '@modules/miscellaneous/urls/www';
import {
  ageVerificationActionUrl,
  parentLinkActionUrl,
} from '@modules/publishing-permissions/constants/tiers';
import { PublishingPermissionsRoute } from '../../v1/constants/audienceReachConstants';
import { useEnrollAllowlistSelfEnrollment } from '../../v1/hooks/useAllowlistSelfEnrollment';
import {
  contentRatingDetailsQueryKey,
  useContentRatingDetails,
} from '../../v1/hooks/useContentRatingDetails';
import { useUniverseCreatorEligibility } from '../../v1/hooks/useUniverseCreatorEligibility';
import ExpeditedReviewDialog from '../../v2/components/ExpeditedReviewDialog';
import TransactionDepositDialog from '../../v2/components/TransactionDepositDialog';
import { audienceReachQueryKey } from '../../v2/hooks/useUniverseAudienceReach';
import { useCreatorEligibilityPolling } from '../hooks/useCreatorEligibilityPolling';
import type { TAudienceReachV3Props } from '../types/audienceReachV3';
import {
  AudienceReachDestination,
  mapAudienceReachRequirements,
  type TAudienceReachDestination,
} from '../utils/mapAudienceReachRequirements';
import { AudienceReachV3 } from './AudienceReachV3';
import AudienceReachV3LoadError from './AudienceReachV3LoadError';
import AudienceReachV3Loading from './AudienceReachV3Loading';

const SUCCESS_SNACKBAR_DURATION_MS = 3000;
// experience-guidelines removes "Content May Vary" asynchronously after a full questionnaire.
const CMV_RECHECK_ATTEMPTS = 10;
const CMV_RECHECK_INTERVAL_MS = 1500;

/** Rendered by the publishing flow below its Creator Hub status view. */
const AudienceReachV3Container: FC<TPublishingAudienceReachProps> = ({
  universeId,
  isPrivate,
  groupId,
  audienceReach,
  onOpenQuestionnaire,
  onOpenAgeVerification,
  isAgeVerificationPolling,
}) => {
  const translation = useTranslation();
  const { translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const router = useRouter();
  const queryClient = useQueryClient();
  // Verifying changes the age estimation status the publishing flow gates on, and can raise the
  // creator's tier, which changes the experience's reach.
  const handleVerified = useCallback(() => {
    void refreshVerificationStatus(queryClient, universeId);
  }, [queryClient, universeId]);
  const { eligibilityQuery, startPolling: startEligibilityPolling } =
    // The publishing flow's age verification dialog polls on its own, so only one poller runs.
    useCreatorEligibilityPolling(handleVerified, { isPaused: isAgeVerificationPolling });
  const { refetch: refetchEligibility } = eligibilityQuery;
  // Non-owners infer ID/2SV from the experience owner's universe creator tier.
  const isNotExperienceOwner = audienceReach !== null && !audienceReach.creatorReach.isCreator;
  const universeCreatorEligibilityQuery = useUniverseCreatorEligibility(
    isNotExperienceOwner ? universeId : 0,
  );
  const { refetch: refetchUniverseCreatorEligibility } = universeCreatorEligibilityQuery;
  // Audience reach counts a "Content May Vary" rating as rated, so experience-guidelines decides
  // whether the full questionnaire is still needed. A failed lookup falls back to reach's rating.
  const contentRatingQuery = useContentRatingDetails(universeId);
  const isContentMayVary = contentRatingQuery.data?.isContentMayVary ?? false;
  const { refetch: refetchContentRating } = contentRatingQuery;
  const contentMaturity = audienceReach?.contentMaturity;
  const previousContentMaturity = useRef(contentMaturity);
  // The publishing flow updates reach right after a questionnaire submission. Recheck until
  // "Content May Vary" is gone, since reach may not change again once the rating is applied.
  useEffect(() => {
    if (previousContentMaturity.current === contentMaturity) {
      return undefined;
    }
    previousContentMaturity.current = contentMaturity;
    let isCancelled = false;
    void (async () => {
      for (let attempt = 0; attempt < CMV_RECHECK_ATTEMPTS; attempt += 1) {
        if (attempt > 0) {
          await new Promise<void>((resolve) => {
            setTimeout(resolve, CMV_RECHECK_INTERVAL_MS);
          });
        }
        if (isCancelled) {
          return;
        }
        const { data } = await refetchContentRating();
        if (isCancelled || data?.isContentMayVary !== true) {
          return;
        }
      }
    })();
    return () => {
      isCancelled = true;
    };
  }, [contentMaturity, refetchContentRating]);
  const [isFeeDialogOpen, setIsFeeDialogOpen] = useState(false);
  const [isExpeditedDialogOpen, setIsExpeditedDialogOpen] = useState(false);
  const [isExpeditedOwnerDialogOpen, setIsExpeditedOwnerDialogOpen] = useState(false);
  // Captured once so the refund-eligible row doesn't flip between renders.
  const [renderedAt] = useState(() => Date.now());
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
  const { mutateAsync: enrollAllowlist, isPending: isEnrollingAllowlist } =
    useEnrollAllowlistSelfEnrollment(universeId);

  const selectDestination = useCallback(
    (destination: TAudienceReachDestination) => {
      switch (destination) {
        case AudienceReachDestination.IdVerification:
          onOpenAgeVerification('id');
          return;
        // Account settings live on www, so open them in a new tab to keep the publishing flow, and
        // poll so the row checks off once the creator verifies there.
        case AudienceReachDestination.AgeVerification:
          window.open(ageVerificationActionUrl, '_blank', 'noopener,noreferrer');
          startEligibilityPolling(CreatorEligibilityEnum.AgeEstimationVerified);
          return;
        case AudienceReachDestination.ParentPermission:
          window.open(parentLinkActionUrl, '_blank', 'noopener,noreferrer');
          return;
        case AudienceReachDestination.AccountSecurity:
          window.open(getAccountSecurityUrl(), '_blank', 'noopener,noreferrer');
          return;
        case AudienceReachDestination.PublishingPermissions:
          void router.push(PublishingPermissionsRoute);
          return;
        case AudienceReachDestination.Questionnaire:
          onOpenQuestionnaire();
          return;
        case AudienceReachDestination.ExpediteReview:
        case AudienceReachDestination.RefundExpeditedFee:
          setIsExpeditedDialogOpen(true);
          return;
        case AudienceReachDestination.ExpediteReviewOwnerOnly:
          setIsExpeditedOwnerDialogOpen(true);
          return;
        case AudienceReachDestination.EnrollAllowlist:
          if (isEnrollingAllowlist) {
            return;
          }
          void enrollAllowlist()
            .then(() => {
              setSnackbarMessage(
                translateWithNamespace(
                  TranslationNamespace.AudienceReach,
                  'Message.SelfEnrollmentSuccess',
                ),
              );
            })
            .catch(() => {
              setSnackbarMessage(
                translateWithNamespace(
                  TranslationNamespace.AudienceReach,
                  'Message.SelfEnrollmentFailed',
                ),
              );
            });
          return;
        case AudienceReachDestination.PayPublishingFee:
          setIsFeeDialogOpen(true);
      }
    },
    [
      enrollAllowlist,
      isEnrollingAllowlist,
      onOpenAgeVerification,
      onOpenQuestionnaire,
      router,
      startEligibilityPolling,
      translateWithNamespace,
    ],
  );

  const reach = useMemo((): TAudienceReachV3Props | undefined => {
    if (
      !audienceReach ||
      !eligibilityQuery.data ||
      contentRatingQuery.isPending ||
      (isNotExperienceOwner && !universeCreatorEligibilityQuery.data)
    ) {
      return undefined;
    }
    const mapped = mapAudienceReachRequirements({
      eligibility: eligibilityQuery.data.creatorEligibility ?? [],
      ageBracket: eligibilityQuery.data.ageBracket,
      isNotExperienceOwner,
      universeCreatorTier: universeCreatorEligibilityQuery.data?.creatorTier,
      reach: audienceReach,
      isContentMayVary,
      now: renderedAt,
    });
    const select = (destination?: TAudienceReachDestination) =>
      destination === undefined ? undefined : () => selectDestination(destination);
    const {
      isAges18Plus,
      identityVerification,
      twoStepVerification,
      contentRating,
      highlyEngagedPlayers,
      publishingFee,
    } = mapped;

    return {
      publicationState: isPrivate ? 'Playtest' : 'Public',
      isAges18Plus,
      requirements: {
        identityVerification: {
          variant: identityVerification.variant,
          status: identityVerification.status,
          onSelect: select(identityVerification.destination),
        },
        twoStepVerification: {
          variant: twoStepVerification.variant,
          status: twoStepVerification.status,
          onSelect: select(twoStepVerification.destination),
        },
        contentRating: {
          status: contentRating.status,
          onSelect: select(contentRating.destination),
        },
        highlyEngagedPlayers: {
          state: highlyEngagedPlayers.state,
          incompleteOffer: highlyEngagedPlayers.incompleteOffer,
          count: highlyEngagedPlayers.count,
          updatedAt: highlyEngagedPlayers.updatedAt,
          refundEligibleAt: highlyEngagedPlayers.refundEligibleAt,
          onSelect: select(highlyEngagedPlayers.destination),
        },
        publishingFee: {
          state: publishingFee.state,
          refundDate: publishingFee.refundDate,
          onSelect: select(publishingFee.destination),
        },
      },
    };
  }, [
    audienceReach,
    contentRatingQuery.isPending,
    eligibilityQuery.data,
    isContentMayVary,
    isNotExperienceOwner,
    isPrivate,
    renderedAt,
    selectDestination,
    universeCreatorEligibilityQuery.data,
  ]);

  const closeSnackbar = useCallback(() => setSnackbarMessage(null), []);
  const closeExpeditedOwnerDialog = useCallback(() => setIsExpeditedOwnerDialogOpen(false), []);
  // The publishing flow owns the reach query; invalidating its key refetches it and updates props.
  const retry = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: audienceReachQueryKey(universeId) });
    void queryClient.invalidateQueries({ queryKey: contentRatingDetailsQueryKey(universeId) });
    void refetchEligibility();
    if (isNotExperienceOwner) {
      void refetchUniverseCreatorEligibility();
    }
  }, [
    isNotExperienceOwner,
    queryClient,
    refetchEligibility,
    refetchUniverseCreatorEligibility,
    universeId,
  ]);

  if (
    audienceReach === null ||
    // A failed verification poll keeps the last eligibility, so only fail when there's none.
    (eligibilityQuery.isError && !eligibilityQuery.data) ||
    universeCreatorEligibilityQuery.isError
  ) {
    return <AudienceReachV3LoadError onRetry={retry} />;
  }

  if (!reach) {
    return <AudienceReachV3Loading />;
  }

  const refundableFee = audienceReach.refundablePublishingFee;

  return (
    <>
      <AudienceReachV3 {...reach} />
      {refundableFee.amount != null ? (
        <TransactionDepositDialog
          universeId={universeId}
          variant={TransactionVariantEnum.PublishFee}
          open={isFeeDialogOpen}
          onOpenChange={setIsFeeDialogOpen}
          openSuccessSnackbar={setSnackbarMessage}
          modalHeading={translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Label.RefundablePublishingFee',
          )}
          modalBody={
            <p className='text-body-medium margin-none'>
              {translateWithNamespace(
                TranslationNamespace.AudienceReach,
                'Description.PublishingFeeDialogV2',
              )}
            </p>
          }
          fee={refundableFee.amount}
          groupId={groupId}
          forceGroupFunds={refundableFee.forceGroupFunds}
        />
      ) : null}
      <ExpeditedReviewDialog
        universeId={universeId}
        isAccountAllAgesTier={audienceReach.creatorReach.creatorTier === CreatorTierEnum.Everyone}
        isRated={!audienceReach.contentMaturity.isUnrated}
        expeditedPublishingFee={audienceReach.expeditedPublishingFee}
        open={isExpeditedDialogOpen}
        onOpenChange={setIsExpeditedDialogOpen}
        openSuccessSnackbar={setSnackbarMessage}
        groupId={groupId}
      />
      <Dialog
        open={isExpeditedOwnerDialogOpen}
        onOpenChange={setIsExpeditedOwnerDialogOpen}
        size='Small'
        isModal
        hasCloseAffordance={false}>
        <DialogContent>
          <div className='flex flex-col padding-large gap-medium'>
            <DialogTitle className='text-heading-small margin-none'>
              {translateWithNamespace(
                TranslationNamespace.AudienceReach,
                'Heading.CannotManageReach',
              )}
            </DialogTitle>
            <p className='text-body-medium margin-none'>
              {tPendingTranslation(
                'Expedited reviews can only be initiated by the game or group owner.',
                "Body text in the dialog that opens when someone who isn't the owner clicks the expedited review row on the Audience Reach page. It tells them only the game owner or group owner can start an expedited review.",
                translationKey(
                  'Description.ExpeditedReviewOwnerOnly',
                  TranslationNamespace.AudienceReach,
                ),
              )}
            </p>
            <div>
              <Button
                variant='Standard'
                size='Small'
                className='width-full'
                onClick={closeExpeditedOwnerDialog}>
                {translateWithNamespace(TranslationNamespace.AudienceReach, 'Action.Close')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {snackbarMessage !== null ? (
        <Snackbar
          title={snackbarMessage}
          autoDismissDurationMs={SUCCESS_SNACKBAR_DURATION_MS}
          shouldAutoDismiss
          onClose={closeSnackbar}
        />
      ) : null}
    </>
  );
};

export default withTranslation(AudienceReachV3Container, [
  TranslationNamespace.AudienceReach,
  TranslationNamespace.PublicPublish,
]);
