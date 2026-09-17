import React, { type FunctionComponent } from 'react';
import { PublishingPlatform, type TPublishingPlatform } from '../telemetry/publishingEvents';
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
  | 'onTitleChanged';

export type TPublishingProps = Omit<
  TPublishingFlowOptions,
  'thumbnailIds' | 'isAgeVerified' | 'platform' | TPublishingOptionalCallbacks
> & {
  platform?: TPublishingPlatform;
  thumbnailIds?: number[];
  isAgeVerified?: boolean;
  onResize?: (size: TPublishingResize) => void;
} & Partial<Pick<TPublishingFlowOptions, TPublishingOptionalCallbacks>>;

export type { TPublishingExperience };

const noop = () => {};
const EmptyThumbnailIds: number[] = [];

const Publishing: FunctionComponent<TPublishingProps> = ({
  platform = PublishingPlatform.Studio,
  thumbnailIds = EmptyThumbnailIds,
  isAgeVerified = true,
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
  const flow = usePublishingFlow({
    ...publishingData,
    platform,
    thumbnailIds,
    isAgeVerified,
    onClose,
    onManagePlaytesters,
    onPromoteWithAds,
    onReachPlayersUnder16,
    onManageReach,
    onOpenQuestionnaire,
    onStartAgeVerification,
    onTitleChanged,
  });
  const View =
    platform === PublishingPlatform.CreatorHub ? CreatorHubPublishingView : StudioPublishingView;

  return <View flow={flow} />;
};

export default Publishing;
