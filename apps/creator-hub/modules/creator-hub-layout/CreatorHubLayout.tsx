import type { PropsWithChildren, ReactNode } from 'react';
import React from 'react';
import { HubMeta } from '@rbx/creator-hub-history';
import type { TProductKey } from '@rbx/creator-hub-navigation';
import { NavigationConfigsProvider } from '@rbx/creator-hub-navigation';
import { useFlag } from '@rbx/flags';
import { Translate, useTranslation } from '@rbx/intl';
import type { TranslateProps } from '@rbx/intl';
import { NoSSR } from '@rbx/ui';
import { enableGroupModerationPage } from '@generated/flags/groups';
import getNavigationEnvironment from '@modules/navigation/utils/getNavigationEnvironment';
import type { TCreatorHubLayoutInnerProps } from './CreatorHubLayoutInner';
import CreatorHubLayoutInner from './CreatorHubLayoutInner';

type AppNavigationProps = {
  disableLeftNavigation?: boolean;
  leftNavigationContents?: ReactNode;
  noBreadCrumbs?: boolean;
  usePublicFooter?: boolean;
};

type CreatorHubLayoutProps = TCreatorHubLayoutInnerProps &
  AppNavigationProps & {
    product?: TProductKey;
    /**
     * Destination for the top-nav nebula analytics assistant chat entrypoint. Computed by the
     * experience layout from the analytics assistant chat flag + analytics-view permission; left
     * unset elsewhere, and its presence alone enables the entrypoint.
     */
    analyticsAssistantChatHref?: string;
    /** Universe id backing the analytics assistant chat entrypoint, used for click telemetry. */
    analyticsAssistantChatUniverseId?: number;
  };

const SIGNAL_R_CROSS_TAB = { enabled: true, isFetched: true };

const CreatorHubLayout: React.FC<PropsWithChildren<CreatorHubLayoutProps>> = ({
  product,
  children,
  beta,
  title,
  secondarySize = 'large',
  secondaryRail,
  pageBanner,
  omitPageTitle,
  analyticsAssistantChatHref,
  analyticsAssistantChatUniverseId,
  ...appNavigationProps
}) => {
  const { noBreadCrumbs, leftNavigationContents } = appNavigationProps;
  const { value: isGroupModerationPageEnabled } = useFlag(enableGroupModerationPage);
  const { translate } = useTranslation();

  const translatedTitle =
    typeof title === 'string'
      ? translate(title)
      : React.isValidElement<TranslateProps>(title) && title.type === Translate
        ? translate(title.props.translationKey, title.props.args)
        : undefined;
  const rail = secondaryRail ?? leftNavigationContents;

  return (
    <NoSSR>
      {noBreadCrumbs && translatedTitle && <HubMeta title={translatedTitle} />}
      <NavigationConfigsProvider
        currentProduct={product ?? 'CreatorDashboard'}
        environment={getNavigationEnvironment()}
        robloxEnvironment={process.env.targetEnvironment}
        target={process.env.buildTarget}
        drawerVariant='belowAppBar'
        signalRCrossTab={SIGNAL_R_CROSS_TAB}
        enableGroupModeration={isGroupModerationPageEnabled ?? false}
        analyticsAssistantChatHref={analyticsAssistantChatHref}
        analyticsAssistantChatUniverseId={analyticsAssistantChatUniverseId}>
        <CreatorHubLayoutInner
          beta={beta}
          title={title}
          secondaryRail={rail}
          pageBanner={pageBanner}
          useBreadcrumbs={!noBreadCrumbs}
          secondarySize={secondarySize}
          omitPageTitle={omitPageTitle}>
          {children}
        </CreatorHubLayoutInner>
      </NavigationConfigsProvider>
    </NoSSR>
  );
};

export default CreatorHubLayout;
