import type { FunctionComponent } from 'react';
import React from 'react';
import { StatusCodes } from '@rbx/core';
import { CircularProgress } from '@rbx/ui';
import { Asset } from '@modules/miscellaneous/common';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { ErrorPage } from '@modules/miscellaneous/error';
import useVoiceAssetGate from '../../home/hooks/useVoiceAssetGate';
import { useCurrentDeveloperItem } from './DeveloperItemProvider';

/**
 * Gates the developer-item routes (configure, permissions) for Voice assets.
 * The creations tab is gated by `useVoiceAssetGate`, but the routes are
 * reachable directly by URL, so a user outside the flag allowlist could
 * otherwise open a Voice asset page. When the loaded asset is a Voice asset
 * and the flag is off, render a 404.
 */
const DeveloperItemVoiceAssetGate: FunctionComponent<React.PropsWithChildren> = ({ children }) => {
  const { developerItemDetails } = useCurrentDeveloperItem();
  const isVoiceAssetEnabled = useVoiceAssetGate();

  if (developerItemDetails?.type === Asset.Voice) {
    // Flag not resolved yet: avoid flashing either the page or a 404.
    if (isVoiceAssetEnabled === undefined) {
      return (
        <EmptyGrid>
          <CircularProgress />
        </EmptyGrid>
      );
    }
    if (!isVoiceAssetEnabled) {
      return <ErrorPage errorCode={StatusCodes.NOT_FOUND} />;
    }
  }

  return <>{children}</>;
};

export default DeveloperItemVoiceAssetGate;
