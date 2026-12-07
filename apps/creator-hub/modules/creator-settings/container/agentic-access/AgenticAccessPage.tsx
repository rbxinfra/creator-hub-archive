import type { PropsWithChildren } from 'react';
import type { PageBodyProps, PageContext, PageScopeResult } from '@rbx/barista-pages';
import { defineBaristaPage, readyInput } from '@rbx/barista-pages';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { isAgenticAccessEnabled } from '@generated/flags/creatorPlatform';
import Authenticated from '@modules/authentication/Authenticated';
import { useAuthentication } from '@modules/authentication/providers';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import BreadcrumbItemType from '@modules/navigation/layout/enums/BreadcrumbsItemType';
import useBreadcrumbRegistration from '@modules/navigation/layout/hooks/useBreadcrumbRegistration';
import { getCreatorSettingsAppNavigationLayout } from '../../CreatorSettingsAppNavigationLayout';
import { useCreatorSettingsLayoutRequests } from '../../hooks/CreatorNotificationsSettingsContext';
import { useAgenticAccessRequest } from './agenticAccessQueries';
import { AgenticAccessSettings } from './AgenticAccessSettings';
import useAgenticAccessCopy from './useAgenticAccessCopy';

type Scope = { userId: number };

function useAgenticAccessScope(): PageScopeResult<Scope> {
  const { user } = useAuthentication();
  const { ready } = useTranslation();
  const flag = useFlag(isAgenticAccessEnabled);
  if (!ready || !flag.ready || !user) {
    return { kind: 'waiting' };
  }
  if (!flag.value || process.env.buildTarget === 'luobu') {
    return { kind: 'unavailable', content: <PageNotFound /> };
  }
  return { kind: 'ready', context: { scope: { userId: user.id } }, scopeKey: String(user.id) };
}

function useRequests({ scope }: PageContext<Scope>) {
  const layout = useCreatorSettingsLayoutRequests();
  const consent = useAgenticAccessRequest({
    id: 'consent',
    purpose: 'data',
    requirement: 'required',
    input: readyInput(scope.userId),
  });
  return { ...layout, consent };
}

function Body({ renderContent, requests }: PageBodyProps<typeof useRequests>) {
  const copy = useAgenticAccessCopy();
  useBreadcrumbRegistration(BreadcrumbItemType.AgenticAccess, copy.title);
  const { user } = useAuthentication();
  const outcome = requests.consent.outcome;
  if (!user) {
    return null;
  }
  return (
    <div className='flex flex-col gap-xlarge'>
      <h1 className='margin-none text-heading-medium content-emphasis'>{copy.title}</h1>
      <div>
        {renderContent(({ data }) => (
          <AgenticAccessSettings
            userId={user.id}
            enabled={data.consent}
            isRefreshing={outcome.kind === 'success' && outcome.refresh.kind === 'refreshing'}
            refreshFailed={outcome.kind === 'success' && outcome.refresh.kind === 'error'}
          />
        ))}
      </div>
    </div>
  );
}

const Translations = withTranslation(
  function Translations({ children }: PropsWithChildren) {
    return <Authenticated>{children}</Authenticated>;
  },
  [TranslationNamespace.Settings, TranslationNamespace.Navigation, TranslationNamespace.Error],
);

export default defineBaristaPage({
  id: 'settings-agentic-access',
  getPageLayout: (page) =>
    getCreatorSettingsAppNavigationLayout(<Translations>{page}</Translations>, {
      omitPageTitle: true,
    }),
  usePageScope: useAgenticAccessScope,
  useRequests,
  PageBody: Body,
  pageConfig: { loggerConfig: { rosId: RosTeams.CreatorHubPlatform } },
});
