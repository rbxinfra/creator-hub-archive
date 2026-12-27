import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { IconButton, SegmentedControl } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useClientSessionTimeline } from '../context/ClientSessionTimelineContext';
import useClientSessionTimelineBounds from '../hooks/useClientSessionTimelineBounds';
import useClientSessionTimelinePlayback from '../hooks/useClientSessionTimelinePlayback';
import { SessionDetailsSide, isSessionDetailsSide } from '../types/SessionDetailsSide';

type ClientSessionTimelineControlsProps = {
  readonly universeId: number | undefined;
  readonly sessionId?: string | undefined;
  readonly jobId?: string;
  readonly side?: SessionDetailsSide;
  readonly onSideChange?: (side: SessionDetailsSide) => void;
};

/** Playback for the session timeline, and optionally which side of a client session to describe. */
const ClientSessionTimelineControls: FC<ClientSessionTimelineControlsProps> = ({
  universeId,
  sessionId,
  jobId,
  side = SessionDetailsSide.Server,
  onSideChange,
}) => {
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const { bounds, openingTimestampMs } = useClientSessionTimelineBounds({
    universeId,
    sessionId,
    jobId,
    side,
  });
  const { isPlaying, resetPlayback, togglePlayback } = useClientSessionTimelinePlayback(
    bounds,
    openingTimestampMs,
  );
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
      { value: SessionDetailsSide.Client, label: clientLabel },
      { value: SessionDetailsSide.Server, label: serverLabel },
    ],
    [clientLabel, serverLabel],
  );
  const { setIsPlaying } = useClientSessionTimeline();
  // The session ran within its server's lifetime, so the moment a reader was looking at on one side
  // is still a moment on the other, and switching keeps it. Playback stops, though: it was stepping
  // through the span of the side being left.
  const handleSideChange = useCallback(
    (value: string) => {
      if (onSideChange && isSessionDetailsSide(value) && value !== side) {
        setIsPlaying(false);
        onSideChange(value);
      }
    },
    [onSideChange, setIsPlaying, side],
  );
  const isTimelineUnavailable = bounds === undefined;

  return (
    <div className='flex wrap items-center gap-medium'>
      {onSideChange !== undefined && (
        <SegmentedControl
          aria-label={sideLabel}
          items={sideItems}
          onValueChange={handleSideChange}
          size='Small'
          value={side}
        />
      )}
      <div className='flex items-center gap-small'>
        <IconButton
          ariaLabel={isPlaying ? pauseLabel : playLabel}
          icon={isPlaying ? 'icon-filled-pause-large' : 'icon-filled-play-large'}
          isDisabled={isTimelineUnavailable}
          onClick={togglePlayback}
          size='Small'
          variant='Standard'
        />
        <IconButton
          ariaLabel={resetLabel}
          icon='icon-regular-arrow-spin-clockwise'
          isDisabled={isTimelineUnavailable}
          onClick={resetPlayback}
          size='Small'
          variant='Standard'
        />
      </div>
    </div>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionTimelineControls, [
  TranslationNamespace.Controls,
  TranslationNamespace.ServerManagement,
]);
