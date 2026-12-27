import type { FC } from 'react';
import React, { useCallback } from 'react';
import { IconButton, TextInput } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { toast } from '@modules/monetization-shared/snackbar/actions';

export type TTokenIdComponentProps = {
  tokenId: string;
};

const TokenIdComponent: FC<React.PropsWithChildren<TTokenIdComponentProps>> = ({ tokenId }) => {
  const { translate } = useTranslation();

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(tokenId);
    toast({
      title: translate('Message.CopySuccess', { item: translate('Label.TokenId') }),
      icon: 'icon-regular-circle-check',
    });
  }, [tokenId, translate]);

  return (
    <div className='margin-top-small flex items-end gap-small'>
      <div className='grow'>
        <TextInput
          id='tokenId'
          label={translate('Label.TokenId')}
          isDisabled
          value={tokenId}
          size='Large'
          className='width-full'
        />
      </div>
      <IconButton
        icon='icon-regular-two-stacked-squares'
        ariaLabel={translate('Action.CopyItem', { item: '' })}
        variant='Utility'
        size='Large'
        onClick={handleCopy}
      />
    </div>
  );
};

export default withTranslation(TokenIdComponent, [
  TranslationNamespace.Creations,
  TranslationNamespace.ConfigureItem,
]);
