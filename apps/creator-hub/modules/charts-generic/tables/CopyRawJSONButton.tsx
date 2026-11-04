import type { FC } from 'react';
import { IconButton } from '@rbx/foundation-ui';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

type CopyRawJSONButtonProps = {
  onClick: () => void;
};

const CopyRawJSONButton: FC<CopyRawJSONButtonProps> = ({ onClick }) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Controls);

  return (
    <IconButton
      ariaLabel={translate('Action.Copy')}
      onClick={onClick}
      icon='icon-regular-two-stacked-squares'
      variant='Utility'
      size='Small'
      className='!size-900 [&>span.icon]:content-system-neutral'
    />
  );
};

export default withTranslation(CopyRawJSONButton, [TranslationNamespace.Controls]);
