import React from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';

function CancelButtonComponent({
  clickFunction,
  disabled,
  loading,
}: {
  clickFunction: () => void;
  disabled: boolean;
  loading: boolean;
}) {
  const { translate } = useTranslation();
  return (
    <Button
      variant='Standard'
      data-testid='cancel-button'
      size='Large'
      isDisabled={disabled}
      isLoading={loading}
      onClick={() => clickFunction()}>
      {translate('Action.Cancel')}
    </Button>
  );
}

export default CancelButtonComponent;
