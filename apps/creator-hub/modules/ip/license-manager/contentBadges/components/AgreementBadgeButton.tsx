import type { FunctionComponent } from 'react';
import { useMemo, useState } from 'react';
import type {
  Badge,
  HydratedAgreementWithHydratedTargetsResponse,
} from '@rbx/client-content-licensing-api/v1';
import {
  BadgeContentType,
  LicenseType,
  RevenueTargetType,
} from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { Button } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useIpSnackbar, { useNeutralIpSnackbar } from '../../../hooks/useIpSnackbar';
import { useGetRevenueTargetsByAgreement } from '../../agreements/hooks/useGetRevenueTargetsByAgreement';
import { canBadgeAgreement } from '../contentBadges';
import { useContentBadgesEnabled } from '../hooks/useContentBadgesEnabled';
import { useSetContentBadgesMutation } from '../hooks/useSetContentBadgesMutation';
import EditContentBadgeDialog from './EditContentBadgeDialog';

interface AgreementBadgeButtonProps {
  agreement: Pick<HydratedAgreementWithHydratedTargetsResponse, 'id' | 'status' | 'license'>;
  /** The experience the agreement targets, when it has one. */
  universeId?: number;
}

/**
 * Lets the IP holder set one badge on every experience and avatar item an active agreement
 * covers. Renders nothing while badges are off or the agreement has nothing to badge.
 */
const AgreementBadgeButton: FunctionComponent<AgreementBadgeButtonProps> = ({
  agreement,
  universeId,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const showToast = useNeutralIpSnackbar();
  const { enqueueErrorSnackbar } = useIpSnackbar();
  const isContentBadgesEnabled = useContentBadgesEnabled();
  const agreementId = agreement.id ?? undefined;
  const isBadgeable = isContentBadgesEnabled && canBadgeAgreement(agreement.status);
  const revenueTargetsQuery = useGetRevenueTargetsByAgreement({
    agreementId,
    enabled: isBadgeable && agreement.license?.licenseType === LicenseType.MarketplaceSale,
  });
  const setBadgesMutation = useSetContentBadgesMutation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const contents = useMemo(() => {
    const collectibles = (revenueTargetsQuery.data ?? []).flatMap(
      ({ revenueTargetType, revenueTargetId }) => {
        const contentId = revenueTargetId?.trim();
        return revenueTargetType === RevenueTargetType.Collectible && contentId
          ? [{ contentType: BadgeContentType.Collectible, contentId }]
          : [];
      },
    );
    return universeId
      ? [
          { contentType: BadgeContentType.Universe, contentId: universeId.toString() },
          ...collectibles,
        ]
      : collectibles;
  }, [revenueTargetsQuery.data, universeId]);

  if (!isBadgeable || !agreementId || contents.length === 0) {
    return null;
  }

  const title = tPendingTranslation(
    'Add badge',
    'Button and dialog title for setting one license badge on every creation in an agreement',
    translationKey('Action.AddAgreementBadge', TranslationNamespace.Licenses),
  );
  const description = tPendingTranslation(
    'Choose the badge shown on every creation in this agreement.',
    'Explains the dialog for setting one license badge on every creation in an agreement',
    translationKey('Description.ChooseAgreementBadge', TranslationNamespace.Licenses),
  );

  const saveBadges = (badges: Badge[]) => {
    setBadgesMutation.mutate(
      { agreementId, contentBadges: contents.map((content) => ({ ...content, badges })) },
      {
        onSuccess: () => {
          setIsDialogOpen(false);
          showToast(
            tPendingTranslation(
              'Badges were added to creations.',
              'Confirmation after the IP holder sets one badge on every creation in an agreement',
              translationKey('Message.AgreementBadgesSaved', TranslationNamespace.Licenses),
            ),
          );
        },
        onError: () => enqueueErrorSnackbar(),
      },
    );
  };

  return (
    <>
      <Button variant='contained' color='secondary' onClick={() => setIsDialogOpen(true)}>
        {title}
      </Button>
      {isDialogOpen ? (
        <EditContentBadgeDialog
          title={title}
          description={description}
          isSaving={setBadgesMutation.isPending}
          onClose={() => setIsDialogOpen(false)}
          onSave={saveBadges}
        />
      ) : null}
    </>
  );
};

export default AgreementBadgeButton;
