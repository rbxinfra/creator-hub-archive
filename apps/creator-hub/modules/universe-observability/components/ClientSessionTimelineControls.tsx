import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { Button, IconButton, SegmentedControl } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import useClientSessionTimelineBounds from '../hooks/useClientSessionTimelineBounds';
import useClientSessionTimelinePlayback from '../hooks/useClientSessionTimelinePlayback';
import {
  ClientSessionDetailsSide,
  isClientSessionDetailsSide,
} from '../types/ClientSessionDetailsSide';

type ClientSessionTimelineControlsProps = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly side: ClientSessionDetailsSide;
  readonly onSideChange: (side: ClientSessionDetailsSide) => void;
};

/** Playback for the session timeline, and which side of the session the page below describes. */
const ClientSessionTimelineControls: FC<ClientSessionTimelineControlsProps> = ({
  universeId,
  sessionId,
  side,
  onSideChange,
}) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const { bounds } = useClientSessionTimelineBounds({ universeId, sessionId, side });
  const { isPlaying, resetPlayback, togglePlayback } = useClientSessionTimelinePlayback(bounds);
  const playLabel = tPendingTranslation(
    'Play session timeline',
    'Accessible label for the button that plays a client session timeline forward in real time.',
    translationKey('Action.PlayClientSessionTimeline', TranslationNamespace.ServerManagement),
  );
  const pauseLabel = tPendingTranslation(
    'Pause session timeline',
    'Accessible label for the button that pauses a playing client session timeline.',
    translationKey('Action.PauseClientSessionTimeline', TranslationNamespace.ServerManagement),
  );
  const sideLabel = tPendingTranslation(
    'Client or server',
    'Accessible label for the control that switches a client session page between describing the player client and the game server the session ran on.',
    translationKey('Label.ClientSessionDetailsSide', TranslationNamespace.ServerManagement),
  );
  const clientLabel = tPendingTranslation(
    'Client',
    'Option that shows the player client side of a client session: its timeline and client data.',
    translationKey('Label.ClientSessionDetailsSideClient', TranslationNamespace.ServerManagement),
  );
  const serverLabel = tPendingTranslation(
    'Server',
    'Option that shows the game server a client session ran on: its lifetime and server data.',
    translationKey('Label.ClientSessionDetailsSideServer', TranslationNamespace.ServerManagement),
  );
  const resetLabel = translate(translationKey('Action.Reset', TranslationNamespace.Controls));

  const sideItems = useMemo(
    () => [
      { value: ClientSessionDetailsSide.Client, label: clientLabel },
      { value: ClientSessionDetailsSide.Server, label: serverLabel },
    ],
    [clientLabel, serverLabel],
  );
  const { resetSelection } = useClientSessionTimeline();
  // The two sides span different stretches of time, so a position on one means nothing on the
  // other and the timeline starts over at the beginning of the side switched to.
  const handleSideChange = useCallback(
    (value: string) => {
      if (isClientSessionDetailsSide(value) && value !== side) {
        resetSelection();
        onSideChange(value);
      }
    },
    [onSideChange, resetSelection, side],
  );
  const isTimelineUnavailable = bounds === undefined;

  return (
    <div className='flex items-center gap-medium'>
      <IconButton
        ariaLabel={isPlaying ? pauseLabel : playLabel}
        icon={isPlaying ? 'icon-regular-pause-large' : 'icon-regular-play-large'}
        isDisabled={isTimelineUnavailable}
        onClick={togglePlayback}
        size='Small'
        variant='Standard'
      />
      <SegmentedControl
        aria-label={sideLabel}
        items={sideItems}
        onValueChange={handleSideChange}
        size='Small'
        value={side}
      />
      <Button
        isDisabled={isTimelineUnavailable}
        onClick={resetPlayback}
        size='Small'
        variant='Standard'>
        {resetLabel}
      </Button>
    </div>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionTimelineControls, [
  TranslationNamespace.Controls,
  TranslationNamespace.ServerManagement,
]);
