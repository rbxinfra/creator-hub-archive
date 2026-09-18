import { StatusCodes } from '@rbx/core';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import type { Item } from '@modules/miscellaneous/common';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { ErrorPage } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import AssociatedItemsGridContainer from './AssociatedItemsGridContainer';

export type SingleAssociatedItemTypeContentSpec = {
  itemType: Item.CatalogAsset | Item.ExperienceSubscription;
};

// NOTE(shumingxu, 11/07/2023): Adapted from AssociatedItemsContainer by removing tab logic for itemType
const SingleAssociatedItemTypeContent = ({ itemType }: SingleAssociatedItemTypeContentSpec) => {
  const { translate } = useTranslation();
  const { gameDetails, canConfigure, isLoadingGame } = useCurrentGame();

  if (canConfigure === false) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  if (canConfigure === null || isLoadingGame) {
    return (
      <EmptyGrid>
        <ProgressCircle variant='Indeterminate' ariaLabel={translate('Label.Loading')} />
      </EmptyGrid>
    );
  }

  if (gameDetails === null || typeof gameDetails.id === 'undefined') {
    return (
      <EmptyGrid>
        <div className='text-body-large content-muted text-align-x-center'>
          {translate('Message.UnableToLoadGame')}
        </div>
      </EmptyGrid>
    );
  }

  return <AssociatedItemsGridContainer universeId={gameDetails.id} itemType={itemType} />;
};

export default withTranslation(SingleAssociatedItemTypeContent, [
  TranslationNamespace.Creations,
  TranslationNamespace.AssetTypes,
  TranslationNamespace.Navigation,
]);
