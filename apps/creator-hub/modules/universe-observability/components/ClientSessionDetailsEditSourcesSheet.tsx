import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { Toggle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TriggerSheet from '@modules/charts-generic/components/TriggerSheet/TriggerSheet';
import type { TriggerSheetAction } from '@modules/charts-generic/components/TriggerSheet/TriggerSheet';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useClientSessionDetailsCards } from '../context/ClientSessionDetailsCardsContext';
import type { ClientSessionDetailsCardId } from './ClientSessionDetailsCardCatalog';

type ClientSessionDetailsSourceToggleProps = {
  readonly cardId: ClientSessionDetailsCardId;
  readonly isEnabled: boolean;
  readonly label: string;
  readonly onEnabledChange: (cardId: ClientSessionDetailsCardId, isEnabled: boolean) => void;
};

const ClientSessionDetailsSourceToggle: FC<ClientSessionDetailsSourceToggleProps> = ({
  cardId,
  isEnabled,
  label,
  onEnabledChange,
}) => {
  const handleCheckedChange = useCallback(
    (isChecked: boolean) => {
      onEnabledChange(cardId, isChecked);
    },
    [cardId, onEnabledChange],
  );

  return (
    <Toggle
      size='Medium'
      placement='Start'
      label={label}
      isChecked={isEnabled}
      onCheckedChange={handleCheckedChange}
    />
  );
};

/**
 * Picks which cards a client session details page shows.
 *
 * Every card in the catalog gets a row, so a card type added later needs nothing here. Toggles take
 * effect as they are flipped rather than on a confirmation: the page behind the sheet is the preview,
 * and turning a card back on is the undo.
 */
const ClientSessionDetailsEditSourcesSheet: FC = () => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const { catalog, enabledCardIds, setCardEnabled } = useClientSessionDetailsCards();
  const editSourcesLabel = tPendingTranslation(
    'Edit sources',
    'Opens a panel for choosing which data sources appear as cards on a client session page.',
    translationKey('Action.EditClientSessionSources', TranslationNamespace.ServerManagement),
  );
  const doneLabel = translate(translationKey('Action.Done', TranslationNamespace.Controls));
  const closeLabel = translate(translationKey('Action.Close', TranslationNamespace.Controls));

  const actions = useMemo<readonly TriggerSheetAction[]>(
    () => [{ label: doneLabel, variant: 'Emphasis' }],
    [doneLabel],
  );

  return (
    <TriggerSheet
      buttonLabel={editSourcesLabel}
      closeLabel={closeLabel}
      title={editSourcesLabel}
      actions={actions}>
      <div className='flex flex-col gap-large'>
        {catalog.map(({ id, sourceLabel }) => (
          <ClientSessionDetailsSourceToggle
            key={id}
            cardId={id}
            label={sourceLabel}
            isEnabled={enabledCardIds.includes(id)}
            onEnabledChange={setCardEnabled}
          />
        ))}
      </div>
    </TriggerSheet>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionDetailsEditSourcesSheet, [
  TranslationNamespace.Controls,
  TranslationNamespace.ServerManagement,
]);
