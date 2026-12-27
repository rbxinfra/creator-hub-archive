import type { FC } from 'react';
import React from 'react';
import { Button, Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';

export type TSubmitButtonComponentProps = {
  clickFunction: () => void;
  disabled: boolean;
  loading: boolean;
  price?: number | undefined;
};

const SubmitButtonComponent: FC<React.PropsWithChildren<TSubmitButtonComponentProps>> = ({
  clickFunction,
  disabled,
  loading,
  price,
}) => {
  const { translate } = useTranslation();
  const CreateJsx =
    price === undefined ? (
      <div />
    ) : (
      <span className='flex items-center'>
        <span>{translate('Action.CreateForPrice', { price: '' })}</span>
        <Icon
          name='icon-filled-robux'
          size='Small'
          data-testid='robux-icon'
          className='[margin:0_5px_0_10px]'
        />
        <span>{price.toLocaleString()}</span>
      </span>
    );

  return (
    <Button
      data-testid='save-button'
      variant='Emphasis'
      size='Large'
      isDisabled={disabled || loading}
      isLoading={loading}
      onClick={() => clickFunction()}>
      {price !== undefined ? CreateJsx : translate('Action.SaveChanges')}
    </Button>
  );
};

export default SubmitButtonComponent;
