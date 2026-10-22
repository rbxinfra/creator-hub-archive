import type { FunctionComponent } from 'react';
import { StatusBadge } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { PresetStatus } from '../types';

type QuickWordsStatusBadgeProps = {
  status: PresetStatus;
  isSystemStatus?: boolean;
  overrideStatus?: PresetStatus;
};

const QuickWordsStatusBadge: FunctionComponent<QuickWordsStatusBadgeProps> = ({
  status,
  isSystemStatus,
  overrideStatus,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PresetChat);
  const effectiveStatus = overrideStatus ?? status;

  switch (effectiveStatus) {
    case 'APPROVED':
    case 'ROBLOX_DEFAULT':
      return (
        <StatusBadge
          size='Small'
          variant='Success'
          label={isSystemStatus ? translate('Status.Published') : translate('Status.Approved')}
        />
      );
    case 'FAILED_PUBLISH':
      return <StatusBadge size='Small' variant='Alert' label={translate('Status.NotApproved')} />;
    case 'PUBLISHING':
      return <StatusBadge size='Small' variant='Standard' label={translate('Status.Pending')} />;
    case 'INELIGIBLE':
    case 'REVOKED_SAFETY':
      return <StatusBadge size='Small' variant='Alert' label={translate('Status.NotApproved')} />;
    case 'FAILED_PIPELINE':
    case 'DRAFT':
    default:
      return <StatusBadge size='Small' variant='Standard' label={translate('Status.Draft')} />;
  }
};

export default QuickWordsStatusBadge;
