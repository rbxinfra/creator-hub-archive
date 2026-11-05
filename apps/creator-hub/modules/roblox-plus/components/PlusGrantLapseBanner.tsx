import { useCallback, type FC } from 'react';
import { CreatorNoticeKeyEnum } from '@rbx/client-core-content-api/v1';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import { useAuthentication } from '@modules/authentication/providers';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { usePublishPermissions } from '@modules/publishing-permissions/hooks/usePublishPermissions';
import { mapPublishPermissionsToView } from '@modules/publishing-permissions/utils/mapPublishPermissionsToView';

const DEV_FORUM_URL = 'https://devforum.roblox.com/t/introducing-roblox-plus/4567894';

export type PlusGrantNoticeKey =
  | (typeof CreatorNoticeKeyEnum)['PlusGrantEndingSoon']
  | (typeof CreatorNoticeKeyEnum)['PlusGrantGracePeriod']
  | (typeof CreatorNoticeKeyEnum)['PlusGrantExpired'];

const isPlusGrantNoticeKey = (key: string): key is PlusGrantNoticeKey =>
  key === CreatorNoticeKeyEnum.PlusGrantEndingSoon ||
  key === CreatorNoticeKeyEnum.PlusGrantGracePeriod ||
  key === CreatorNoticeKeyEnum.PlusGrantExpired;

type PlusGrantLapseBannerContentProps = {
  phase: PlusGrantNoticeKey;
  onDismiss: () => void;
};

export const PlusGrantLapseBannerContent: FC<PlusGrantLapseBannerContentProps> = ({
  phase,
  onDismiss,
}) => {
  const { translateWithNamespace } = useTranslation();

  const message = {
    [CreatorNoticeKeyEnum.PlusGrantEndingSoon]: translateWithNamespace(
      TranslationNamespace.Home,
      'Description.PlusGrantLapseEnds',
    ),
    [CreatorNoticeKeyEnum.PlusGrantGracePeriod]: translateWithNamespace(
      TranslationNamespace.Home,
      'Description.PlusGrantLapseGrace',
    ),
    [CreatorNoticeKeyEnum.PlusGrantExpired]: translateWithNamespace(
      TranslationNamespace.Home,
      'Description.PlusGrantLapseEnded',
    ),
  }[phase];

  return (
    <Alert
      variant='Feedback'
      severity={phase === CreatorNoticeKeyEnum.PlusGrantExpired ? 'Warning' : 'Info'}
      primaryActionLabel={translateWithNamespace(TranslationNamespace.Home, 'Action.GetPlus')}
      primaryActionHref={
        phase === CreatorNoticeKeyEnum.PlusGrantEndingSoon
          ? DEV_FORUM_URL
          : `https://${process.env.robloxSiteDomain}/plus`
      }
      closeLabel={translateWithNamespace(TranslationNamespace.Creations, 'Action.Dismiss')}
      onDismiss={onDismiss}>
      <span>{message}</span>
    </Alert>
  );
};

const DismissiblePlusGrantLapseBanner: FC<{ phase: PlusGrantNoticeKey }> = ({ phase }) => {
  const { user } = useAuthentication();
  const [isDismissed, setIsDismissed] = useLocalStorage(
    `plusGrantLapseBanner.${phase}.${user?.id ?? 'anonymous'}`,
    false,
  );
  const handleDismiss = useCallback(() => setIsDismissed(true), [setIsDismissed]);

  if (isDismissed) {
    return null;
  }

  return (
    <div className='margin-bottom-[var(--gap-large)]'>
      <PlusGrantLapseBannerContent phase={phase} onDismiss={handleDismiss} />
    </div>
  );
};

const PlusGrantLapseBanner: FC = () => {
  const { data: publishPermissions, isPending, isError } = usePublishPermissions();

  if (isPending || isError || !publishPermissions) {
    return null;
  }

  const { noticeKeys } = mapPublishPermissionsToView(publishPermissions);
  const phase = [...noticeKeys].find(isPlusGrantNoticeKey);
  if (!phase) {
    return null;
  }

  return <DismissiblePlusGrantLapseBanner key={phase} phase={phase} />;
};

export default withTranslation(PlusGrantLapseBanner, [
  TranslationNamespace.Home,
  TranslationNamespace.Creations,
]);
