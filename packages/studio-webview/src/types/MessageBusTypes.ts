import type { Locale } from '@rbx/intl';
import type StudioTheme from '../enums/StudioTheme';

export interface RequestResponseParams<TRequestParams, TResponseParams> {
  requestParams: TRequestParams;
  responseParams: TResponseParams;
}

export type EmptyParams = Record<string, never> | void;

export interface InternalChangeThemeRequestParams {
  theme: StudioTheme;
}

export interface InternalChangeVolumeRequestParams {
  volume: number;
}

export interface InternalInitRequestParams {
  capabilities: string[];
}

export interface InternalInitResponseParams {
  capabilities: string[];
  metadata?: Record<string, string>; // Optional object to store metadata from Studio (ex: studioSid, placeId, etc)
}

export type SnackbarType = 'Loading' | 'Error' | 'Info';

export type SnackbarResult = 'Success' | 'Error';

export interface ShowSnackbarPayload {
  itemId: string;
  message: string;
  actionButtonText?: string;
  type?: SnackbarType;
  progress?: number;
  result?: SnackbarResult;
}

export interface HideSnackbarPayload {
  itemId: string;
}

export type SnackbarError = 'INVALID_PARAMS' | 'DIALOG_MANAGER_NOT_FOUND' | 'SNACKBAR_FAILED';

export interface SnackbarResponse {
  success: boolean;
  error?: SnackbarError;
}

export interface BaseEventTypes {
  'internal:changeTheme': RequestResponseParams<InternalChangeThemeRequestParams, EmptyParams>;
  'internal:changeVolume': RequestResponseParams<InternalChangeVolumeRequestParams, EmptyParams>;
  'internal:hideSnackbar': RequestResponseParams<HideSnackbarPayload, SnackbarResponse>;
  'internal:init': RequestResponseParams<InternalInitRequestParams, InternalInitResponseParams>;
  'internal:showSnackbar': RequestResponseParams<ShowSnackbarPayload, SnackbarResponse>;
}

export type MessageName = keyof BaseEventTypes;

export type TMessageCallback<TRequestParams, TResponseParams> = (
  data: TRequestParams,
) => TResponseParams;

export enum MessageBusEventType {
  Fire = 'fire',
  Response = 'response',
  Request = 'request',
}

export type MessageBusEventMetadata = {
  type: MessageBusEventType;
  uuid?: string;
};

export type TMessageBusCallback<TRequestParams> = (
  messageBusEventData: TRequestParams,
  eventMetadata: MessageBusEventMetadata,
) => void;

export type StudioConfiguration = {
  theme: StudioTheme; // initial theme when the web app loads in, refreshed on reload
  locale: Locale;
  isPrewarm: boolean; // Indicates if this is initialized as a prewarm instance to avoid unnecessary initialization/errors
  studioSid?: string;
  osPlatform?: string;
  osVersion?: string;
  preInitStylesApplied?: boolean;
  volume?: number; // initial volume when the web app loads in, refreshed on reload
};
