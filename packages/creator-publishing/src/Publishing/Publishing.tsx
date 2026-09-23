import React, { type FunctionComponent, useMemo } from 'react';
import { PublishingPlatform, type TPublishingPlatform } from '../telemetry/publishingEvents';
import type { TAgeVerificationStatusResult } from './age-verification/useAgeVerificationStatus';
import usePublishingFlow, {
  type TPublishingExperience,
  type TPublishingFlowOptions,
} from './hooks/usePublishingFlow';
import CreatorHubPublishingView from './views/CreatorHubPublishingView';
import StudioPublishingView from './views/StudioPublishingView';

export type TPublishingResize = {
  width?: number;
  height?: number;
};

type TPublishingOptionalCallbacks =
  | 'onClose'
  | 'onManagePlaytesters'
  | 'onPromoteWithAds'
  | 'onReachPlayersUnder16'
  | 'onManageReach'
  | 'onOpenQuestionnaire'
  | 'onStartAgeVerification'
  | 'onPlaytest'
  | 'onOpenStudio'
  | 'onTitleChanged';

export type TPublishingProps = Omit<
  TPublishingFlowOptions,
  'thumbnailIds' | 'ageVerification' | 'platform' | TPublishingOptionalCallbacks
> & {
  platform?: TPublishingPlatform;
  thumbnailIds?: number[];
  isAgeVerified?: boolean;
  ageVerification?: TAgeVerificationStatusResult;
  onResize?: (size: TPublishingResize) => void;
} & Partial<Pick<TPublishingFlowOptions, TPublishingOptionalCallbacks>>;

export type { TPublishingExperience };

const noop = () => {};
const EmptyThumbnailIds: number[] = [];

const Publishing: FunctionComponent<TPublishingProps> = ({
  platform = PublishingPlatform.Studio,
  thumbnailIds = EmptyThumbnailIds,
  isAgeVerified = true,
  ageVerification,
  onPlaytest = noop,
  onOpenStudio = noop,
  onClose = noop,
  onManagePlaytesters = noop,
  onPromoteWithAds = noop,
  onReachPlayersUnder16 = noop,
  onManageReach = noop,
  onOpenQuestionnaire = noop,
  onStartAgeVerification = noop,
  onTitleChanged = noop,
  ...publishingData
}) => {
  const resolvedAgeVerification = useMemo<TAgeVerificationStatusResult>(
    () =>
      ageVerification ?? {
        status: isAgeVerified,
        canInvitePlaytesters: isAgeVerified,
        startPolling: noop,
        stopPolling: noop,
        isPolling: false,
      },
    [ageVerification, isAgeVerified],
  );
  const flow = usePublishingFlow({
    ...publishingData,
    platform,
    thumbnailIds,
    ageVerification: resolvedAgeVerification,
    onClose,
    onManagePlaytesters,
    onPromoteWithAds,
    onReachPlayersUnder16,
    onManageReach,
    onOpenQuestionnaire,
    onStartAgeVerification,
    onTitleChanged,
    onPlaytest,
    onOpenStudio,
  });
  const View =
    platform === PublishingPlatform.CreatorHub ? CreatorHubPublishingView : StudioPublishingView;

  return <View flow={flow} />;
};

export default Publishing;
