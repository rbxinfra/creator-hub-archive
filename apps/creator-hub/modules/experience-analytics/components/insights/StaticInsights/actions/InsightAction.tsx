'use memo';

import type { FC, ReactNode } from 'react';
import React, { useCallback } from 'react';
import { Button, useMediaQuery } from '@rbx/ui';
import { StaticInsightType } from '@modules/clients/analytics/developerAnalyticsAggregations';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useCopyUniverseLink from './useCopyUniverseLink';
import useStudioEditPlaceLauncher from './useStudioEditPlaceLauncher';

export enum InsightActionType {
  LinkToDoc = 'Doc',
  EditInStudio = 'EditInStudio',
  CopyLink = 'CopyLink',
}

const hideInMobile = new Set<StaticInsightType>([
  StaticInsightType.OnboardRegularUpdates,
  StaticInsightType.OnboardImproveCoreLoop,
]);

type InsightActionProps = {
  insightType: StaticInsightType;
  actionText: ReactNode;
};

const InsightAction: FC<InsightActionProps> = ({ insightType, actionText }) => {
  const { id: universeId } = useUniverseResource();
  const hideActionOnMobile = hideInMobile.has(insightType) ?? false;
  const { isLoading: isCopyLinkLoading, copyLink } = useCopyUniverseLink(universeId);
  const {
    isLoading: isEditInStudioLoading,
    launch: launchStudio,
    dialog: studioDialog,
  } = useStudioEditPlaceLauncher(universeId);

  // 'md' is used here because tablets should not display the actions if insight type is configured to hide.
  const isCompactView = useMediaQuery((theme) => theme.breakpoints.down('Large'));

  const renderButton = useCallback(
    (isLoading: boolean, onButtonClick: () => Promise<void>) => (
      <Button
        disabled={isLoading}
        data-testid='actionButton'
        color='secondary'
        size='small'
        variant='text'
        onClick={() => {
          void onButtonClick();
        }}>
        {actionText}
      </Button>
    ),
    [actionText],
  );

  if (isCompactView && hideActionOnMobile) {
    return null;
  }

  switch (insightType) {
    case StaticInsightType.OnboardImproveCoreLoop:
    case StaticInsightType.OnboardRegularUpdates: {
      return (
        <>
          {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- renderButton returns a Button element. */}
          {renderButton(isEditInStudioLoading, launchStudio)}
          {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- The Studio hook returns dialog elements, never bare text. */}
          {studioDialog}
        </>
      );
    }
    case StaticInsightType.OnboardInviteUsers: {
      return renderButton(isCopyLinkLoading, copyLink);
    }
    default: {
      const exhaustiveCheck: never = insightType;
      throw new Error(`Unhandled insight type ${String(exhaustiveCheck)}`);
    }
  }
};

export default InsightAction;
