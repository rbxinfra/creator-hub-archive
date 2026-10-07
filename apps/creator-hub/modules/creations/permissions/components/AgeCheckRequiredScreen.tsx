import type { FC } from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { EmptyState } from '@modules/miscellaneous/components';

const AGE_VERIFICATION_URL = `https://${process.env.robloxSiteDomain}/my/account?idVerification#!/info`;

type AgeCheckRequiredScreenProps = {
  isOwner: boolean;
};

const AgeCheckRequiredScreen: FC<AgeCheckRequiredScreenProps> = ({ isOwner }) => {
  const { translateWithNamespace } = useTranslation();
  return (
    <EmptyState
      title={translateWithNamespace('CreatorDashboard.Creations', 'Heading.AgeCheckRequired')}
      description={translateWithNamespace(
        'CreatorDashboard.Creations',
        'Description.AgeCheckRequired',
      )}
      illustration='noPermissions'>
      {isOwner && (
        <Button
          as='a'
          href={AGE_VERIFICATION_URL}
          target='_blank'
          rel='noopener noreferrer'
          variant='Emphasis'
          size='Medium'>
          {translateWithNamespace('CreatorDashboard.Controls', 'Action.Verify')}
        </Button>
      )}
    </EmptyState>
  );
};

export default AgeCheckRequiredScreen;
