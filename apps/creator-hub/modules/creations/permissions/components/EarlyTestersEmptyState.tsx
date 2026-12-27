import type { FC } from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { EmptyState } from '@modules/miscellaneous/components';
import { MAX_EARLY_TESTERS } from './EarlyTestersTable';

type EarlyTestersEmptyStateProps = {
  onAdd: () => void;
};

const EarlyTestersEmptyState: FC<EarlyTestersEmptyStateProps> = ({ onAdd }) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Creations');
  return (
    <EmptyState
      title={translate('Label.NoEarlyTesters')}
      description={translate('Description.AddUpToNumberFriends', {
        number: MAX_EARLY_TESTERS.toString(),
      })}
      illustration='noUsers'>
      <Button as='button' variant='Emphasis' size='Medium' onClick={onAdd}>
        {translate('Action.AddEarlyTesters')}
      </Button>
    </EmptyState>
  );
};

export default EarlyTestersEmptyState;
