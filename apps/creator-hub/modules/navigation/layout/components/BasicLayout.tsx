import type { FunctionComponent } from 'react';
import React from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { CookieConsentBanner } from '@rbx/cookie-banner';
import {
  AssistantTab,
  NavigationConfigsOverride,
  TopNavigation,
  PublicFooter,
  PrivateFooter,
  AuthenticationStatusContainer,
} from '@rbx/creator-hub-navigation';
import { Grid, CircularProgress, NoSSR } from '@rbx/ui';
import NotificationTray from '../../topNavigation/components/NotificationTray';
import useFooterBehavior from '../hooks/useFooterBehavior';
import useBasicLayoutStyles from './BasicLayout.styles';
import useLayoutStyles from './Layout.styles';

const PrivacyChoicesFooterLink = dynamic(
  () => import('../../components/PrivacyChoicesFooterLink'),
  { ssr: false },
);

export interface BasicLayoutProps {
  classes?: Partial<{ root: string; footer: string; header: string }>;
  isReady?: boolean;
  product?: 'CreatorHub' | 'CreatorDashboard' | 'RoadMap' | 'DataCollection';
  showHeader?: boolean;
  showNotificationTray?: boolean;
  scrollContainerRef?: React.Ref<HTMLDivElement>;
}

const BasicLayout: FunctionComponent<React.PropsWithChildren<BasicLayoutProps>> = ({
  isReady = true,
  product,
  children,
  classes,
  showHeader = true,
  showNotificationTray = true,
  scrollContainerRef,
}) => {
  const router = useRouter();
  const footerBehavior = useFooterBehavior();
  const currentProduct = product ?? (router.basePath === '' ? 'CreatorHub' : 'CreatorDashboard');

  const {
    classes: { scrollableY },
    cx,
  } = useLayoutStyles();
  const {
    classes: { root, main, content },
  } = useBasicLayoutStyles();

  return (
    <NavigationConfigsOverride currentProduct={currentProduct} drawerVariant='fullScreen'>
      <NoSSR>
        <Grid className={root} container flexDirection='column' wrap='nowrap'>
          {showHeader && (
            <TopNavigation
              className={cx(classes?.header)}
              rightContent={
                <Grid container justifyContent='flex-end' wrap='nowrap'>
                  <AssistantTab />
                  {showNotificationTray && <NotificationTray />}
                  <AuthenticationStatusContainer />
                </Grid>
              }
            />
          )}
          <Grid
            ref={scrollContainerRef}
            container
            flexDirection='column'
            flexWrap='nowrap'
            alignItems='center'
            className={cx(main, scrollableY)}>
            <Grid container className={content} justifyContent='center' alignItems='center'>
              {isReady ? children : <CircularProgress />}
            </Grid>

            <footer>
              <PublicFooter />
              <PrivateFooter
                behavior={footerBehavior}
                additionalLinks={<PrivacyChoicesFooterLink inline />}
              />
            </footer>
          </Grid>
        </Grid>
        <CookieConsentBanner />
      </NoSSR>
    </NavigationConfigsOverride>
  );
};

export default BasicLayout;
