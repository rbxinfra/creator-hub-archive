import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import { AddIcon, Button } from '@rbx/ui';
import { getCreateEventUrl } from '../../utils/eventUtils';

interface CreateEventButtonProps {
  color: 'primaryBrand' | 'primary';
}

const CreateEventButton: FunctionComponent<CreateEventButtonProps> = ({ color }) => {
  const { translate } = useTranslation();
  const router = useRouter();

  const handleCreateEventButtonClick = useCallback(() => {
    const { id } = router.query;
    if (typeof id !== 'string') {
      return;
    }
    void router.push(getCreateEventUrl(id));
  }, [router]);

  return (
    <Button
      data-testid='create-event-button'
      variant='contained'
      size='large'
      color={color}
      aria-label={translate('Action.EECreateEventOrUpdate')}
      onClick={handleCreateEventButtonClick}>
      <AddIcon />
      <span>&nbsp;</span>
      <span>{translate('Action.EECreateEventOrUpdate')}</span>
    </Button>
  );
};

export default CreateEventButton;
