import type { FC } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useClientSessionDetailsCards } from '../context/ClientSessionDetailsCardsContext';
import { SessionDetailsSide } from '../types/SessionDetailsSide';
import SessionDetailsCardGrid, { ServerJobCardGrid } from './SessionDetailsCardGrid';

type ClientSessionDetailsDraggableCardsProps = {
  readonly side: SessionDetailsSide;
};

/** The cards a reader has turned on for one side of the page, arranged in a draggable card grid. */
const ClientSessionDetailsDraggableCards: FC<ClientSessionDetailsDraggableCardsProps> = ({
  side,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { cardContext, catalog, commitLayout, layout } = useClientSessionDetailsCards(side);

  const clientLabel = tPendingTranslation(
    'Client session details',
    'Accessible label for the reorderable client session charts and logs section.',
    translationKey('Label.ClientSessionDraggableDetails', TranslationNamespace.ServerManagement),
  );
  const serverLabel = tPendingTranslation(
    'Server details',
    'Accessible label for the reorderable cards describing the game server a client session ran on.',
    translationKey(
      'Label.ClientSessionServerDraggableDetails',
      TranslationNamespace.ServerManagement,
    ),
  );

  const gridProps = { catalog, layout, onLayoutChange: commitLayout };
  return side === SessionDetailsSide.Server ? (
    <ServerJobCardGrid {...gridProps} {...cardContext} label={serverLabel} />
  ) : (
    <SessionDetailsCardGrid {...gridProps} cardContext={cardContext} label={clientLabel} />
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionDetailsDraggableCards, [
  TranslationNamespace.ServerManagement,
]);
