export const RobloxEnvironment = {
  Sitetest1: 'sitetest1',
  Sitetest2: 'sitetest2',
  Sitetest3: 'sitetest3',
  Production: 'production',
} as const;

export const RobloxTarget = {
  Global: 'global',
  Luobu: 'luobu',
} as const;

export type TRobloxEnvironment = (typeof RobloxEnvironment)[keyof typeof RobloxEnvironment];
export type TRobloxTarget = (typeof RobloxTarget)[keyof typeof RobloxTarget];

export enum EStudioTaskType {
  Default = 'Default',
  ReturnFromLogin = 'ReturnFromLogin',
  EditPlace = 'EditPlace',
  EditPlaceRevision = 'EditPlaceRevision',
  ViewAsset = 'ViewAsset',
}

export type StudioDialogTranslationsMessageKeys =
  | 'CheckingStudio'
  | 'StartYourCreation'
  | 'OpenStudioError';
export type StudioDialogTranslationsActionKeys = 'DownloadStudio';
export type StudioDialogTranslations = Record<
  `Message.${StudioDialogTranslationsMessageKeys}` | `Action.${StudioDialogTranslationsActionKeys}`,
  string
>;

type Fetcher = () => Promise<string | undefined>;
export type StudioFetchers = Record<'userChannel', Fetcher>;

export type StudioDialogParams =
  | {
      task: EStudioTaskType.Default | EStudioTaskType.ReturnFromLogin;
    }
  | {
      task: EStudioTaskType.EditPlace;
      universeId: string;
      placeId: string;
      adPlacementId?: string;
      /**
       * Process ID of the Studio instance that linked out, so Studio can route back to it.
       * Only sent with `adPlacementId`.
       */
      referrerId?: string;
    }
  | {
      task: EStudioTaskType.EditPlaceRevision;
      universeId: string;
      placeId: string;
      placeVersion: string;
      scriptUniqueId?: string;
      scriptPath?: string;
      startLine?: number;
      endLine?: number;
      startCharacter?: number;
      endCharacter?: number;
    }
  | {
      task: EStudioTaskType.ViewAsset;
      assetId: string;
    };
export type StudioDialogEvents = 'startAttempt' | 'startSuccess' | 'download' | 'close';
export const AUTH_CODE_HASH_FAILED = 'hash_failed';
export type StudioDialogEventHelpers = {
  getDownloadCode?: () => Promise<string | undefined>;
  hasAuthCode?: boolean;
  // Lowercase hex SHA-1 of the launch auth code; matches Studio's MagicAuthCodeHash login telemetry field.
  // AUTH_CODE_HASH_FAILED when a code was sent but could not be hashed (e.g. no crypto.subtle off https).
  authCodeHash?: string;
};
export type StudioDialogEventHandler = (
  params: StudioDialogParams,
  helpers?: StudioDialogEventHelpers,
) => void;
export type StudioDialogErrorHandler = (error: Error, params: StudioDialogParams) => void;
export type StudioDialogEventHandlers = Partial<
  Record<StudioDialogEvents, StudioDialogEventHandler>
>;

export type TStudioProtocolScheme =
  | 'roblox-studio-sitetest3'
  | 'roblox-studio-sitetest2'
  | 'roblox-studio-sitetest1'
  | 'roblox-studio'
  | 'roblox-studio-qq';
export type TStudioDistributorType = 'Global';

export type TStudioProtocolParamsBase = {
  userId: string;
  locale: string;
  protocolScheme: TStudioProtocolScheme;
  distributorType: TStudioDistributorType;
  baseUrl?: string;
  channel: string;
  // Single-use magic authorization code for Web -> Studio auto-login. When set
  // and non-empty, the deeplink carries `+authCode:<code>+authCodeType:magic`
  // so Studio can redeem it and skip the login modal.
  authCode?: string;
};
