import type { PropsWithChildren, ReactNode } from 'react';
import React from 'react';
import { HubMeta } from '@rbx/creator-hub-history';
import type { TProductKey } from '@rbx/creator-hub-navigation';
import { NavigationConfigsOverride } from '@rbx/creator-hub-navigation';
import { Translate, useTranslation } from '@rbx/intl';
import type { TranslateProps } from '@rbx/intl';
import { NoSSR } from '@rbx/ui';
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

const CreatorHubLayout: React.FC<PropsWithChildren<CreatorHubLayoutProps>> = ({
  product,
  children,
  beta,
  title,
  secondarySize = 'large',
  secondaryRail,
  pageBanner,
  omitPageTitle,
  PageProvider,
  analyticsAssistantChatHref,
  analyticsAssistantChatUniverseId,
  ...appNavigationProps
}) => {
  const { noBreadCrumbs, leftNavigationContents } = appNavigationProps;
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
      <NavigationConfigsOverride
        currentProduct={product ?? 'CreatorDashboard'}
        drawerVariant='belowAppBar'
        analyticsAssistantChatHref={analyticsAssistantChatHref}
        analyticsAssistantChatUniverseId={analyticsAssistantChatUniverseId}>
        <CreatorHubLayoutInner
          beta={beta}
          title={title}
          secondaryRail={rail}
          pageBanner={pageBanner}
          useBreadcrumbs={!noBreadCrumbs}
          secondarySize={secondarySize}
          omitPageTitle={omitPageTitle}
          PageProvider={PageProvider}>
          {children}
        </CreatorHubLayoutInner>
      </NavigationConfigsOverride>
    </NoSSR>
  );
};

export default CreatorHubLayout;
