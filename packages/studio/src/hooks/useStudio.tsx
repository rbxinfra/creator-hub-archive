import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { getCurrentPlatform, Platform } from '@rbx/core';
import { Dialog, makeStyles } from '@rbx/ui';
import StudioDialog from '../components/StudioDialog';
import { useStudioResources } from '../StudioResourcesContext';
import type { TStudioProtocolScheme, TStudioDistributorType } from '../types';
import {
  AUTH_CODE_HASH_FAILED,
  EStudioTaskType,
  type StudioDialogParams,
  type StudioDialogTranslations,
  type StudioDialogEventHandlers,
} from '../types';
import fetchMagicToken from '../utils/fetchMagicToken';
import fetchStudioLaunchMagicToken from '../utils/fetchStudioLaunchMagicToken';
import { getStudioProtocolURL, openStudioProtocol, waitForStudioCheck } from '../utils/studioUtils';

type TUseStudioOutput = {
  isCompatible: boolean;
  open: (
    params: StudioDialogParams,
    context: {
      userId?: number;
      locale: string;
      protocolScheme: TStudioProtocolScheme;
      distributorType: TStudioDistributorType;
      baseUrl?: string;
    },
  ) => Promise<void>;
  dialog: React.ReactElement;
  getStudioDownloadUrlAsync: () => Promise<string>;
};

enum EDialogState {
  Error = 'Error',
  Download = 'Download',
  Loading = 'Loading',
}

const useStudioDialogStyles = makeStyles()((theme) => ({
  dialog: {
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- legacy `background.media` token has no 1:1 `surface` equivalent; migrating it is a separate design change out of scope for this PR
    backgroundColor: theme.palette.background.media,
    padding: '40px 20px 30px 20px',
    minWidth: 400,
  },
}));

// TODO: Extract this and generateRandomBase64 into a shared crypto utility.
async function sha1Hex(token: string): Promise<string> {
  const buffer = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(token));
  const hashArray = Array.from(new Uint8Array(buffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
}

const useStudio = (
  translations: StudioDialogTranslations,
  eventHandlers?: StudioDialogEventHandlers,
): TUseStudioOutput => {
  const currentPlatform = getCurrentPlatform();

  const resources = useStudioResources();
  const {
    classes: { dialog },
  } = useStudioDialogStyles();

  const [dialogState, setDialogState] = useState<EDialogState>();
  const [magicToken, setMagicToken] = useState<string>();
  const dialogStateRef = useRef(dialogState);
  const paramsRef = useRef<StudioDialogParams | undefined>(undefined);

  const getStudioDownloadUrlAsync = useCallback(async () => {
    const token = await fetchMagicToken(resources);
    return typeof token === 'undefined'
      ? resources.downloadURL
      : `${resources.downloadURL}?code=${token}`;
  }, [resources]);

  const getDownloadCode = useCallback(async () => {
    return typeof magicToken === 'undefined' ? undefined : sha1Hex(magicToken);
  }, [magicToken]);

  const onDialogParamsChange = useCallback((params: StudioDialogParams | undefined) => {
    paramsRef.current = params;
  }, []);
  const onDialogStateChange = useCallback((state: typeof dialogState) => {
    dialogStateRef.current = state;

    setDialogState(state);
  }, []);
  // Callers may pass a fresh handlers object every render; reading it through a ref keeps
  // closeDialog, and with it the window blur listener, stable.
  const eventHandlersRef = useRef(eventHandlers);
  useEffect(() => {
    eventHandlersRef.current = eventHandlers;
  }, [eventHandlers]);
  const closeDialog = useCallback(() => {
    const params = paramsRef.current;
    onDialogParamsChange(undefined);
    onDialogStateChange(undefined);
    if (typeof params !== 'undefined') {
      eventHandlersRef.current?.close?.(params);
    }
  }, [onDialogParamsChange, onDialogStateChange]);

  const handleWindowBlur = useCallback(() => {
    if (dialogStateRef.current === EDialogState.Download) {
      closeDialog();
    }
  }, [closeDialog]);

  useEffect(() => {
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [handleWindowBlur]);

  const open: TUseStudioOutput['open'] = useCallback(
    async (params, { userId, locale, protocolScheme, distributorType, baseUrl }) => {
      try {
        onDialogParamsChange(params);
        onDialogStateChange(EDialogState.Loading);
        eventHandlers?.startAttempt?.(params);

        const [userChannel, token, launchToken] = await Promise.all([
          resources.fetchUserChannel(),
          fetchMagicToken(resources),
          fetchStudioLaunchMagicToken(resources, (error) => resources.onError(error, params)),
        ]);
        setMagicToken(token);

        const baseStudioProtocolArgs = {
          userId: userId?.toString() ?? '',
          locale,
          protocolScheme,
          distributorType,
          baseUrl,
          channel: userChannel,
          authCode: launchToken,
        };

        let studioProtocolUrl = '';
        switch (params.task) {
          case EStudioTaskType.EditPlace:
            studioProtocolUrl = getStudioProtocolURL({
              ...baseStudioProtocolArgs,
              task: params.task,
              universeId: params.universeId,
              placeId: params.placeId,
              adPlacementId: params.adPlacementId,
              referrerId: params.referrerId,
            });
            break;
          case EStudioTaskType.EditPlaceRevision:
            studioProtocolUrl = getStudioProtocolURL({
              ...baseStudioProtocolArgs,
              task: params.task,
              universeId: params.universeId,
              placeId: params.placeId,
              placeVersion: params.placeVersion,
              scriptUniqueId: params.scriptUniqueId,
              scriptPath: params.scriptPath,
              startLine: params.startLine,
              endLine: params.endLine,
              startCharacter: params.startCharacter,
              endCharacter: params.endCharacter,
            });
            break;
          case EStudioTaskType.ViewAsset:
            studioProtocolUrl = getStudioProtocolURL({
              ...baseStudioProtocolArgs,
              task: params.task,
              assetId: params.assetId,
            });
            break;
          case EStudioTaskType.Default:
          case EStudioTaskType.ReturnFromLogin:
            studioProtocolUrl = getStudioProtocolURL({
              ...baseStudioProtocolArgs,
              task: params.task,
            });
            break;
        }

        openStudioProtocol(studioProtocolUrl);

        const hasAuthCode = typeof launchToken !== 'undefined' && launchToken !== '';
        const authCodeHash = hasAuthCode
          ? await sha1Hex(launchToken).catch(() => AUTH_CODE_HASH_FAILED)
          : undefined;
        eventHandlers?.startSuccess?.(params, { hasAuthCode, authCodeHash });

        await waitForStudioCheck();
        onDialogStateChange(EDialogState.Download);
      } catch (e) {
        onDialogStateChange(EDialogState.Error);
        resources.onError(e instanceof Error ? e : new Error(String(e)), params);
      }
    },
    [eventHandlers, onDialogParamsChange, onDialogStateChange, resources],
  );

  const downloadUrl =
    typeof magicToken === 'undefined'
      ? resources.downloadURL
      : `${resources.downloadURL}?code=${magicToken}`;

  const studioLoadingDialog = useMemo(
    () => (
      <Dialog classes={{ paper: dialog }} maxWidth='XSmall' open={dialogState !== undefined}>
        {dialogState === EDialogState.Loading && (
          <StudioDialog.Loading logoSrc={resources.logoSrc} translations={translations} />
        )}
        {dialogState === EDialogState.Error && (
          <StudioDialog.Error
            onClose={closeDialog}
            logoSrc={resources.logoSrc}
            translations={translations}
          />
        )}
        {dialogState === EDialogState.Download && (
          <StudioDialog.Download
            onClose={closeDialog}
            onDownload={() => {
              if (typeof paramsRef.current !== 'undefined') {
                eventHandlers?.download?.(paramsRef.current, { getDownloadCode });
              }
            }}
            downloadUrl={downloadUrl}
            logoSrc={resources.logoSrc}
            translations={translations}
          />
        )}
      </Dialog>
    ),
    [
      closeDialog,
      dialog,
      dialogState,
      getDownloadCode,
      downloadUrl,
      eventHandlers,
      resources.logoSrc,
      translations,
    ],
  );

  return {
    open,
    dialog: studioLoadingDialog,
    isCompatible: currentPlatform === Platform.Windows || currentPlatform === Platform.macOS,
    getStudioDownloadUrlAsync,
  };
};

export default useStudio;
