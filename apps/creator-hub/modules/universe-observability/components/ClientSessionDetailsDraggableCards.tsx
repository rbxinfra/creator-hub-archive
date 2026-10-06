import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import CardGrid from '../card-grid/components/CardGrid';
import { useClientSessionDetailsCards } from '../context/ClientSessionDetailsCardsContext';
import type { ClientSessionDetailsCardDefinition } from './ClientSessionDetailsCardCatalog';

/** The client session details cards a reader has turned on, arranged in a draggable card grid. */
const ClientSessionDetailsDraggableCards: FC = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { cardContext, catalog, commitLayout, layout } = useClientSessionDetailsCards();

  const label = tPendingTranslation(
    'Client session details',
    'Accessible label for the reorderable client session charts and logs section.',
    translationKey('Label.ClientSessionDraggableDetails', TranslationNamespace.ServerManagement),
  );

  const definitionsById = useMemo(
    () =>
      new Map<string, ClientSessionDetailsCardDefinition>(
        catalog.map((definition) => [definition.id, definition]),
      ),
    [catalog],
  );
  const renderCard = useCallback(
    (cardId: string) => {
      const definition = definitionsById.get(cardId);
      if (!definition) {
        return null;
      }
      const { Component, titleLabel } = definition;
      return <Component {...cardContext} titleLabel={titleLabel} />;
    },
    [cardContext, definitionsById],
  );

  return (
    <CardGrid layout={layout} onLayoutChange={commitLayout} renderCard={renderCard} label={label} />
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionDetailsDraggableCards, [
  TranslationNamespace.ServerManagement,
]);
