import type { FunctionComponent, ReactElement } from 'react';
import React, { useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ErrorBoundary } from '@sentry/nextjs';
import type { NotificationButton } from '@rbx/client-creator-notification-streams-api/v1';
import { Button, Snackbar } from '@rbx/foundation-ui';
import useSendNotificationCtaRequest from '../../queries/useSendNotificationCtaRequest';
import useLaunchStudioAction from '../hooks/useLaunchStudioAction';

type TNotificationCtaButtonProps = {
  button: NotificationButton;
  onCtaClick?: (button: NotificationButton) => void;
};

const stopSnackbarClickPropagation = (event: React.MouseEvent) => {
  event.stopPropagation();
};

const NotificationCtaButtonContent: FunctionComponent<TNotificationCtaButtonProps> = ({
  button,
  onCtaClick,
}) => {
  const { action, httpRequest, timeoutMs, buttonText, successText, errorText } = button;

  const { launchStudioAction, dialog } = useLaunchStudioAction();
  const studioDialog: ReactElement = dialog;
  const { mutate, reset, isPending, isSuccess, isError, submittedAt } =
    useSendNotificationCtaRequest();

  const handleClick = useCallback(
    (event: React.MouseEvent) => {
      // The notification card may be wrapped in a link; keep the click local.
      event.stopPropagation();
      event.preventDefault();
      // Trigger any external click handlers, like metrics or marking as read.
      onCtaClick?.(button);
      // Assumes only one of httpRequest and action is provided
      if (httpRequest) {
        // A GET request is a plain redirect to its URL, like the notification's clickAction;
        // all other button fields are ignored in this flow.
        if (httpRequest.method.toLowerCase() === 'get') {
          // `noopener` blocks window.opener; omit `noreferrer` so Roblox destinations still get Referer.
          window.open(httpRequest.url, '_blank', 'noopener');
          return;
        }
        // Otherwise, fire HTTP request in background
        mutate({ httpRequest, timeoutMs });
      } else if (action) {
        launchStudioAction(action);
      }
    },
    [action, button, launchStudioAction, httpRequest, timeoutMs, mutate, onCtaClick],
  );

  let snackbarText: string | null | undefined;
  if (isSuccess) {
    snackbarText = successText;
  } else if (isError) {
    snackbarText = errorText;
  }

  return (
    <>
      <Button
        variant='Standard'
        size='Small'
        className='grow basis-0'
        isLoading={isPending}
        isDisabled={isPending}
        onClick={handleClick}>
        {buttonText}
      </Button>
      {snackbarText && typeof document !== 'undefined'
        ? createPortal(
            <Snackbar
              // Deriving key from submittedAt causes snackbar to show on every request
              key={submittedAt}
              title={snackbarText}
              shouldAutoDismiss
              onClose={reset}
              onClick={stopSnackbarClickPropagation}
            />,
            document.body,
          )
        : null}
      {studioDialog}
    </>
  );
};

NotificationCtaButtonContent.displayName = 'NotificationCtaButtonContent';

const HiddenFallback: FunctionComponent = () => null;
HiddenFallback.displayName = 'HiddenFallback';

// `useLaunchStudioAction` throws at render when the host lacks an ambient `StudioResourcesProvider`.
// The boundary contains that to this button instead of unmounting the surrounding tray/host app.
const NotificationCtaButton: FunctionComponent<TNotificationCtaButtonProps> = ({
  button,
  onCtaClick,
}) => (
  <ErrorBoundary fallback={<HiddenFallback />}>
    <NotificationCtaButtonContent button={button} onCtaClick={onCtaClick} />
  </ErrorBoundary>
);

NotificationCtaButton.displayName = 'NotificationCtaButton';

export default NotificationCtaButton;
