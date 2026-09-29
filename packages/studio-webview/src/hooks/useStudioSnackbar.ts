import { useCallback, useMemo } from 'react';
import { MessageBusError, MessageBusErrorCode } from '../components/MessageBusError';
import { StudioWebViewMessageBusEvent } from '../enums/StudioWebViewMessageBusEvent';
import type {
  HideSnackbarPayload,
  RequestResponseParams,
  ShowSnackbarPayload,
  SnackbarError,
  SnackbarResponse,
} from '../types/MessageBusTypes';
import type { StudioWebViewMessageBusContextType } from '../types/StudioWebViewMessageBusContextType';
import type { StudioWebViewMessageBusEventTypesWithDefaults } from '../types/StudioWebViewMessageBusEventTypes';

export const STUDIO_SNACKBAR_CAPABILITY = 'snackbar:v1';

export type StudioSnackbarError = SnackbarError | 'UNSUPPORTED' | 'TIMED_OUT' | 'MESSAGE_BUS_ERROR';

export type StudioSnackbarResult =
  | { success: true }
  | { success: false; error: StudioSnackbarError };

export interface UseStudioSnackbarResult {
  canUseSnackbar: () => boolean;
  showSnackbar: (payload: ShowSnackbarPayload) => Promise<StudioSnackbarResult>;
  hideSnackbar: (payload: HideSnackbarPayload) => Promise<StudioSnackbarResult>;
}

type SnackbarMessageBusContext<
  TEventTypes extends StudioWebViewMessageBusEventTypesWithDefaults & {
    [K in keyof TEventTypes]: RequestResponseParams<unknown, unknown>;
  },
> = Pick<StudioWebViewMessageBusContextType<TEventTypes>, 'call' | 'initHandshakeResponse'>;

const isValidItemId = (itemId: string): boolean => itemId.trim().length > 0;

const isValidShowPayload = ({ itemId, message, progress }: ShowSnackbarPayload): boolean =>
  isValidItemId(itemId) &&
  message.trim().length > 0 &&
  (progress === undefined || (Number.isFinite(progress) && progress >= 0 && progress <= 1));

const normalizeShowPayload = ({
  itemId,
  message,
  actionButtonText,
  type,
  progress,
  result,
}: ShowSnackbarPayload): ShowSnackbarPayload => ({
  itemId,
  message,
  ...(actionButtonText === undefined ? {} : { actionButtonText }),
  ...(type === undefined ? {} : { type }),
  ...(progress === undefined ? {} : { progress }),
  ...(result === undefined ? {} : { result }),
});

const normalizeResponse = (response: SnackbarResponse): StudioSnackbarResult =>
  response.success
    ? { success: true }
    : { success: false, error: response.error ?? 'SNACKBAR_FAILED' };

const normalizeError = (error: unknown): StudioSnackbarResult => {
  if (error instanceof MessageBusError && error.code === MessageBusErrorCode.TIMED_OUT) {
    return { success: false, error: 'TIMED_OUT' };
  }

  return { success: false, error: 'MESSAGE_BUS_ERROR' };
};

/**
 * Provides the Studio-native snackbar:v1 lifecycle over the WebView message bus.
 *
 * Callers should use a unique itemId for each concurrent notification. `showSnackbar` creates or
 * updates an item, so call it again with the same itemId to revise an existing snackbar. Continue
 * sending Loading when its appearance is desired, but do not expect it to pin the snackbar. A
 * terminal update should include its final message and result. All methods resolve a result instead
 * of throwing, so callers can implement an in-page fallback or await Studio acknowledgement before
 * closing their WebView.
 *
 * Current Studio limitations: Loading is not pinned, progress is not rendered, and result does not
 * visibly resolve a Loading snackbar yet. The final message does render. Action-button clicks are
 * not delivered to web; snackbars are queued and their duration is controlled by Studio. Never use
 * the action button as the only path for a required action.
 */
const useStudioSnackbar = <
  TEventTypes extends StudioWebViewMessageBusEventTypesWithDefaults & {
    [K in keyof TEventTypes]: RequestResponseParams<unknown, unknown>;
  },
>({
  call,
  initHandshakeResponse,
}: SnackbarMessageBusContext<TEventTypes>): UseStudioSnackbarResult => {
  const canUseSnackbar = useCallback(
    () => initHandshakeResponse?.capabilities.includes(STUDIO_SNACKBAR_CAPABILITY) ?? false,
    [initHandshakeResponse],
  );

  const requestSnackbar = useCallback(
    async (payload: ShowSnackbarPayload): Promise<StudioSnackbarResult> => {
      if (!canUseSnackbar()) {
        return { success: false, error: 'UNSUPPORTED' };
      }

      if (!isValidShowPayload(payload)) {
        return { success: false, error: 'INVALID_PARAMS' };
      }

      try {
        return normalizeResponse(
          await call(StudioWebViewMessageBusEvent.showSnackbar, normalizeShowPayload(payload)),
        );
      } catch (error: unknown) {
        return normalizeError(error);
      }
    },
    [call, canUseSnackbar],
  );

  const showSnackbar = useCallback(
    (payload: ShowSnackbarPayload) => requestSnackbar(payload),
    [requestSnackbar],
  );

  const hideSnackbar = useCallback(
    async (payload: HideSnackbarPayload): Promise<StudioSnackbarResult> => {
      if (!canUseSnackbar()) {
        return { success: false, error: 'UNSUPPORTED' };
      }

      if (!isValidItemId(payload.itemId)) {
        return { success: false, error: 'INVALID_PARAMS' };
      }

      try {
        return normalizeResponse(
          await call(StudioWebViewMessageBusEvent.hideSnackbar, { itemId: payload.itemId }),
        );
      } catch (error: unknown) {
        return normalizeError(error);
      }
    },
    [call, canUseSnackbar],
  );

  return useMemo(
    () => ({ canUseSnackbar, hideSnackbar, showSnackbar }),
    [canUseSnackbar, hideSnackbar, showSnackbar],
  );
};

export default useStudioSnackbar;
