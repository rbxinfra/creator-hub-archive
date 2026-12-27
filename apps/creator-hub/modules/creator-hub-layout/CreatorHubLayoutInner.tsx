import type { ComponentType, PropsWithChildren } from 'react';
import React, { Fragment, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { CookieConsentBanner } from '@rbx/cookie-banner';
import {
  CreatorHubLayout as CreatorHubLayoutBase,
  REQUIRED_TRANSLATION_NAMESPACES,
} from '@rbx/creator-hub-navigation';
import { Translate, useTranslation, withTranslation } from '@rbx/intl';
import { Label, Typography, Grid } from '@rbx/ui';
import { EStudioTaskType, useStudio } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import PrivacyChoicesFooterLink from '@modules/navigation/components/PrivacyChoicesFooterLink';
import AppBreadcrumbs from '@modules/navigation/layout/components/AppBreadcrumbs';
import CreatorWorkspaceContainer from './CreatorWorkspaceContainer';
export const SCROLL_CONTAINER_ID = 'applayout-scroll-container';

const PrivacyChoicesFooterLinkDynamic = dynamic(() => Promise.resolve(PrivacyChoicesFooterLink), {
  ssr: false,
});

export type TCreatorHubLayoutInnerProps = {
  title?: React.ReactNode;
  beta?: boolean;
  secondaryRail?: React.ReactNode;
  pageBanner?: React.ReactNode;
  useBreadcrumbs?: boolean;
  secondarySize?: 'large' | 'small' | 'experience';
  omitPageTitle?: boolean;
  /** Shared page/navigation context, mounted below the persistent app shell. */
  PageProvider?: ComponentType<PropsWithChildren>;
};

const CreatorHubLayoutInner: React.FunctionComponent<
  PropsWithChildren<TCreatorHubLayoutInnerProps>
> = ({
  title,
  beta = false,
  secondaryRail,
  pageBanner,
  useBreadcrumbs = false,
  secondarySize = 'small',
  omitPageTitle = false,
  PageProvider = Fragment,
  children,
}) => {
  const { open, dialog } = useStudio();
  const { translate } = useTranslation();

  const openStudio = useCallback(() => {
    open({ task: EStudioTaskType.Default });
  }, [open]);

  const isTranslateElement = React.isValidElement(title) && title.type === Translate;

  const pageTitle: React.ReactNode =
    typeof title === 'string' ? (
      <h1 className='text-heading-large margin-none'>{translate(title)}</h1>
    ) : isTranslateElement ? (
      <h1 className='text-heading-large margin-none'>{title}</h1>
    ) : (
      (title ?? null)
    );

  return (
    <CreatorHubLayoutBase>
      <CreatorWorkspaceContainer />
      {dialog}
      <CreatorHubLayoutBase.Header>
        {useBreadcrumbs ? (
          <AppBreadcrumbs inLayoutHeader />
        ) : (
          <Grid container alignItems='center' gap='8px'>
            {pageTitle}
            {beta && (
              <Typography>
                <Label labelText={translate('Label.Beta')} />
              </Typography>
            )}
          </Grid>
        )}
      </CreatorHubLayoutBase.Header>
      <PageProvider>
        <CreatorHubLayoutBase.Rail openStudio={openStudio} secondarySize={secondarySize}>
          {secondaryRail}
        </CreatorHubLayoutBase.Rail>
        <CreatorHubLayoutBase.PageContent
          id={SCROLL_CONTAINER_ID}
          banner={pageBanner}
          additionalLinks={<PrivacyChoicesFooterLinkDynamic inline />}>
          <div className='width-full height-full'>
            {useBreadcrumbs && ((!omitPageTitle && pageTitle) ?? beta) && (
              <div className='flex items-center gap-small padding-bottom-large'>
                {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- Layout callers own title nodes; string titles are wrapped in translated headings above. */}
                {!omitPageTitle && pageTitle}
                {beta && (
                  <Typography>
                    <Label labelText={translate('Label.Beta')} />
                  </Typography>
                )}
              </div>
            )}
            {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- Layout callers forward page elements through this slot. */}
            {children}
          </div>
        </CreatorHubLayoutBase.PageContent>
      </PageProvider>
      <CookieConsentBanner />
    </CreatorHubLayoutBase>
  );
};

export default withTranslation(CreatorHubLayoutInner, [
  ...REQUIRED_TRANSLATION_NAMESPACES,
  TranslationNamespace.RightsPortal,
  TranslationNamespace.DeveloperProducts,
  TranslationNamespace.Passes,
  TranslationNamespace.Creations,
  TranslationNamespace.PageTitles,
  TranslationNamespace.Features,
  TranslationNamespace.Privacy,
  TranslationNamespace.Error,
  TranslationNamespace.Analytics,
  TranslationNamespace.TalentHubV2,
  TranslationNamespace.Licenses,
  TranslationNamespace.PlayerFeedback,
  TranslationNamespace.RevenueShareAgreements,
  TranslationNamespace.TaxDocumentation,
]);
