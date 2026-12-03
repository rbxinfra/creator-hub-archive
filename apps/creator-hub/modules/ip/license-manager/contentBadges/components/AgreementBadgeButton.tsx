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
import { canBadgeAgreement, getContentBadges } from '../contentBadges';
import { useContentBadgesEnabled } from '../hooks/useContentBadgesEnabled';
import { useGetContentBadgesByAgreement } from '../hooks/useGetContentBadgesByAgreement';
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
  const isBadgeable =
    isContentBadgesEnabled && canBadgeAgreement(agreement.status, agreement.license?.licenseType);
  const coversAvatarItems =
    agreement.license?.licenseType === LicenseType.MarketplaceSale ||
    (agreement.license?.licenseType === LicenseType.InternalLicense && !universeId);
  const revenueTargetsQuery = useGetRevenueTargetsByAgreement({
    agreementId,
    enabled: isBadgeable && coversAvatarItems,
  });
  const contentBadgesQuery = useGetContentBadgesByAgreement({ agreementId, enabled: isBadgeable });
  const setBadgesMutation = useSetContentBadgesMutation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const contents = useMemo(() => {
    // The service rejects a request that lists the same content twice.
    const collectibleIds = new Map<string, string>();
    (revenueTargetsQuery.data ?? []).forEach(({ revenueTargetType, revenueTargetId }) => {
      const contentId = revenueTargetId?.trim();
      const key = contentId?.toLowerCase();
      if (revenueTargetType === RevenueTargetType.Collectible && contentId && key) {
        collectibleIds.set(key, collectibleIds.get(key) ?? contentId);
      }
    });
    const collectibles = [...collectibleIds.values()].map((contentId) => ({
      contentType: BadgeContentType.Collectible,
      contentId,
    }));
    return universeId
      ? [
          { contentType: BadgeContentType.Universe, contentId: universeId.toString() },
          ...collectibles,
        ]
      : collectibles;
  }, [revenueTargetsQuery.data, universeId]);

  // Selected when every creation shows the same badge, otherwise nothing is.
  const initialBadges = useMemo(() => {
    if (!contentBadgesQuery.isSuccess) {
      return undefined;
    }
    const [first, ...rest] = contents.map(({ contentType, contentId }) =>
      getContentBadges(contentBadgesQuery.data, contentType, contentId),
    );
    const isShared = rest.every((badges) => badges.join() === first?.join());
    return first && isShared ? first : undefined;
  }, [contentBadgesQuery.data, contentBadgesQuery.isSuccess, contents]);

  if (!isBadgeable || !agreementId || contents.length === 0) {
    return null;
  }

  const title = tPendingTranslation(
    'Edit badge',
    'Button and dialog title for setting one license badge on every creation in an agreement',
    translationKey('Action.EditAgreementBadge', TranslationNamespace.Licenses),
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
              'You updated the badge for every creation. It can take up to 15 minutes for people to see it.',
              'Confirmation after the IP holder sets one badge on every creation in an agreement, noting that people may not see the new badge for up to 15 minutes',
              translationKey(
                'Message.AgreementBadgeUpdatedWithDelay',
                TranslationNamespace.Licenses,
              ),
            ),
          );
        },
        onError: () => enqueueErrorSnackbar(),
      },
    );
  };

  return (
    <>
      <Button
        variant='contained'
        color='secondary'
        disabled={contentBadgesQuery.isLoading}
        onClick={() => setIsDialogOpen(true)}>
        {title}
      </Button>
      {isDialogOpen ? (
        <EditContentBadgeDialog
          title={title}
          description={description}
          initialValue={initialBadges}
          isSaving={setBadgesMutation.isPending}
          onClose={() => setIsDialogOpen(false)}
          onSave={saveBadges}
        />
      ) : null}
    </>
  );
};

export default AgreementBadgeButton;
