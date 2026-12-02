import { memo } from 'react';
import NextLink from 'next/link';
import { useTranslationWithNamespace } from '@rbx/intl';
import { Button } from '@rbx/ui';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';

type Props = {
  universeId: number;
  className?: string;
};

const getCreatePassLink = dashboard.getCreatePassUrl;

function CreatePassButton({ universeId, className }: Props) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Creations);

  return (
    <Button
      className={className}
      data-testid='createAssociatedItemsButton' // Keep this for legacy tests
      variant='contained'
      size='large'
      component={NextLink}
      href={getCreatePassLink(universeId)}>
      {translate('Action.Create')}
    </Button>
  );
}
export default memo(CreatePassButton);
