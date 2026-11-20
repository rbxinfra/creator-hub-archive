import type { PropsWithChildren } from 'react';
import { useRouter } from 'next/router';
import type { PageBodyProps } from '@rbx/barista-pages';
import { defineBaristaPage } from '@rbx/barista-pages';
import { Translate, useTranslation, withTranslation } from '@rbx/intl';
import usePageTranslationScope from '@modules/barista-pages/hooks/usePageTranslationScope';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getCreatorSettingsAppNavigationLayout } from '../../CreatorSettingsAppNavigationLayout';
import { useCreatorSettingsLayoutRequests } from '../../hooks/CreatorNotificationsSettingsContext';
import PreferencesContainer from './PreferencesContainer';

function PreferencesBody({
  renderContent,
}: PageBodyProps<typeof useCreatorSettingsLayoutRequests>) {
  return renderContent(() => <PreferencesContainer />);
}

function usePreferencesScope() {
  const scope = usePageTranslationScope();
  const { translateWithNamespace } = useTranslation();
  const { reload } = useRouter();
  if (
    scope.kind === 'ready' &&
    (!translateWithNamespace(TranslationNamespace.Preferences, 'Title.DocumentationLanguage') ||
      !translateWithNamespace(TranslationNamespace.Navigation, 'Heading.Preferences'))
  ) {
    // The translation provider resolves empty bundles on failure; those are not usable copy.
    return { kind: 'unavailable' as const, content: <LoadError onReload={reload} /> };
  }
  return scope;
}

const PreferencesTranslations = withTranslation(
  function PreferencesTranslations({ children }: PropsWithChildren) {
    return children;
  },
  [TranslationNamespace.Preferences, TranslationNamespace.Navigation],
);

export default defineBaristaPage({
  id: 'settings-preferences',
  getPageLayout: (page) =>
    getCreatorSettingsAppNavigationLayout(
      <PreferencesTranslations>{page}</PreferencesTranslations>,
      {
        title: (
          <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.Preferences' />
        ),
        noBreadCrumbs: true,
      },
    ),
  usePageScope: usePreferencesScope,
  useRequests: useCreatorSettingsLayoutRequests,
  PageBody: PreferencesBody,
  pageConfig: {
    loggerConfig: { rosId: RosTeams.CreatorHubPlatform },
  },
});
