import React from 'react';
import { useTranslation } from '@rbx/intl';
import { Button } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type TButtonVariants = 'Initiate' | 'Cancel';
type TOwnershipTransferButtonProps = {
  variant: TButtonVariants;
  disabled?: boolean;
  onClick: () => void;
};

const cancelOwnershipTransferKey = 'Action.CancelOwnershipTransfer';

const OwnershipTransferButton = ({ variant, onClick, disabled }: TOwnershipTransferButtonProps) => {
  const translations = useTranslation();
  const { translate } = translations;
  const { tPendingTranslation } = useTranslationWrapper(translations);
  const translatedText =
    variant === 'Initiate'
      ? tPendingTranslation(
          'Transfer Group',
          "Button in a group's Ownership section that opens the group ownership transfer flow.",
          translationKey('Action.TransferGroup', TranslationNamespace.OwnershipTransfer),
        )
      : translate(cancelOwnershipTransferKey);

  return (
    <Button
      color='secondary'
      variant='contained'
      size='small'
      disabled={disabled}
      onClick={onClick}>
      {translatedText}
    </Button>
  );
};

export default OwnershipTransferButton;
