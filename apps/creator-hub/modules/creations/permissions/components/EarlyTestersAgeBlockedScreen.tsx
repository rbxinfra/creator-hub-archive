import type { FC } from 'react';
import { useTranslationWithNamespace } from '@rbx/intl';
import { EmptyState } from '@modules/miscellaneous/components';

const REQUIRED_AGE = 9;

const EarlyTestersAgeBlockedScreen: FC = () => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Creations');
  return (
    <EmptyState
      title={translate('Heading.EarlyTestersAgeBlocked')}
      description={translate('Description.EarlyTestersAgeBlocked', {
        age: REQUIRED_AGE.toString(),
      })}
      illustration='noPermissions'
    />
  );
};

export default EarlyTestersAgeBlockedScreen;
