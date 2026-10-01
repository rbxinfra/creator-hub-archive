import { useCallback, useMemo, useState, type FC } from 'react';
import { useRouter } from 'next/router';
import { TransactionVariantEnum } from '@rbx/client-core-content-transaction-api/v1';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Snackbar } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useExperienceOwner from '@modules/commerce/hooks/useExperienceOwner';
import Creator from '@modules/miscellaneous/common/enums/Creator';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getAccountSecurityUrl } from '@modules/miscellaneous/urls/www';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import {
  ageVerificationActionUrl,
  idVerificationActionUrl,
  parentLinkActionUrl,
} from '@modules/publishing-permissions/constants/tiers';
import { useCreatorEligibility } from '@modules/publishing-permissions/hooks/useCreatorEligibility';
import {
  ExperienceQuestionnaireRoute,
  PublishingPermissionsRoute,
} from '../../v1/constants/audienceReachConstants';
import TransactionDepositDialog from '../../v2/components/TransactionDepositDialog';
import { useUniverseAudienceReach } from '../../v2/hooks/useUniverseAudienceReach';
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

const AudienceReachV3Container: FC = () => {
  const { translateWithNamespace } = useTranslation();
  const router = useRouter();
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  const reachQuery = useUniverseAudienceReach(universeId);
  const eligibilityQuery = useCreatorEligibility();
  const { refetch: refetchReach } = reachQuery;
  const { refetch: refetchEligibility } = eligibilityQuery;
  const { isExperienceOwner, isFetched: isOwnerFetched } = useExperienceOwner();
  const [isFeeDialogOpen, setIsFeeDialogOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);

  const selectDestination = useCallback(
    (destination: TAudienceReachDestination) => {
      switch (destination) {
        case AudienceReachDestination.IdVerification:
          window.location.assign(idVerificationActionUrl);
          return;
        case AudienceReachDestination.AgeVerification:
          window.location.assign(ageVerificationActionUrl);
          return;
        case AudienceReachDestination.ParentPermission:
          window.location.assign(parentLinkActionUrl);
          return;
        case AudienceReachDestination.AccountSecurity:
          window.location.assign(getAccountSecurityUrl());
          return;
        case AudienceReachDestination.PublishingPermissions:
          void router.push(PublishingPermissionsRoute);
          return;
        case AudienceReachDestination.Questionnaire:
          void router.push(
            `/dashboard/creations/experiences/${universeId}${ExperienceQuestionnaireRoute}`,
          );
          return;
        case AudienceReachDestination.EngagementDocs:
          window.open(
            `${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/production/publishing/kids-and-select#publishing-requirements`,
            '_blank',
            'noopener,noreferrer',
          );
          return;
        case AudienceReachDestination.PayPublishingFee:
          setIsFeeDialogOpen(true);
      }
    },
    [router, universeId],
  );

  const reach = useMemo((): TAudienceReachV3Props | undefined => {
    // Group rows depend on ownership, so wait for it rather than briefly showing the owner rows.
    if (!reachQuery.data || !eligibilityQuery.data || !isOwnerFetched) {
      return undefined;
    }
    const mapped = mapAudienceReachRequirements({
      eligibility: eligibilityQuery.data.creatorEligibility ?? [],
      ageBracket: eligibilityQuery.data.ageBracket,
      isExperienceOwner,
      reach: reachQuery.data,
    });
    const select = (destination?: TAudienceReachDestination) =>
      destination === undefined ? undefined : () => selectDestination(destination);
    const {
      identityVerification,
      twoStepVerification,
      contentRating,
      highlyEngagedPlayers,
      publishingFee,
    } = mapped;

    return {
      publicationState: mapped.publicationState,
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
    eligibilityQuery.data,
    isExperienceOwner,
    isOwnerFetched,
    reachQuery.data,
    selectDestination,
  ]);

  const closeSnackbar = useCallback(() => setSnackbarMessage(null), []);
  const retry = useCallback(() => {
    void refetchReach();
    void refetchEligibility();
  }, [refetchEligibility, refetchReach]);

  if (reachQuery.isError || eligibilityQuery.isError) {
    return <AudienceReachV3LoadError onRetry={retry} />;
  }

  if (!gameDetails || !reachQuery.data || !reach) {
    return <AudienceReachV3Loading />;
  }

  const creator = gameDetails.creator;
  const groupId = creator?.type === Creator.Group ? creator.id : undefined;
  const refundableFee = reachQuery.data.refundablePublishingFee;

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

export default withTranslation(AudienceReachV3Container, [TranslationNamespace.AudienceReach]);
