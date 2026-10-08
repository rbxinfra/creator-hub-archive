import type { FC, MouseEvent } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import { HubMeta } from '@rbx/creator-hub-history';
import { Breadcrumbs } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { useMediaQuery } from '@rbx/ui';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useBreadcrumbItemNames } from '@modules/navigation/layout/contexts/BreadcrumbItemNameContext';
import BreadcrumbItemType from '@modules/navigation/layout/enums/BreadcrumbsItemType';
import { useGroups } from '@modules/providers/groups/GroupsProvider';

const LIST_PATH = '/dashboard/issues-and-appeals';

type IssuesAndAppealsBreadcrumbsProps = {
  requiresCommunity?: boolean;
};

/**
 * All tools / Issues & appeals, plus the issue type on its details page. Below Large the layout
 * header can't shrink, and a long issue type would push the whole page past the window, so it
 * gets only Issues & appeals there. Renders nothing where the page 404s (gate off, or the list
 * outside a community), so the header matches an unknown URL's.
 */
const IssuesAndAppealsBreadcrumbs: FC<IssuesAndAppealsBreadcrumbsProps> = ({
  requiresCommunity = false,
}) => {
  const router = useRouter();
  const isCompact = useMediaQuery((theme) => theme.breakpoints.down('Large'));
  const { ready, translateWithNamespace } = useTranslation();
  const violationLabel = useBreadcrumbItemNames()[BreadcrumbItemType.GameViolation];
  const { isFetched, params } = useIXPParameters(IXPLayers.CreatorHubGameAppeals);
  const { currentGroup } = useGroups();

  if (!ready || !isFetched || !params.gameAppealsEnabled || (requiresCommunity && !currentGroup)) {
    return null;
  }
  const listLabel = translateWithNamespace(
    TranslationNamespace.Navigation,
    'Heading.IssuesAndAppeals',
  );
  const goToList = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) {
      return;
    }
    event.preventDefault();
    void router.push(LIST_PATH);
  };
  return (
    <>
      <HubMeta title={violationLabel ?? listLabel} />
      {isCompact ? (
        <NextLink href={LIST_PATH} className='content-emphasis no-underline'>
          {listLabel}
        </NextLink>
      ) : (
        <Breadcrumbs
          ariaLabel={translateWithNamespace(
            TranslationNamespace.UnifiedNavigation,
            'Label.Breadcrumbs',
          )}
          expansionAriaLabel={translateWithNamespace(
            TranslationNamespace.UnifiedNavigation,
            'Label.Expand',
          )}
          items={[
            {
              label: translateWithNamespace(
                TranslationNamespace.UnifiedNavigation,
                'Heading.AllTools',
              ),
            },
            { label: listLabel, href: LIST_PATH, onClick: goToList },
            ...(violationLabel ? [{ label: violationLabel }] : []),
          ]}
        />
      )}
    </>
  );
};

export default withTranslation(IssuesAndAppealsBreadcrumbs, [
  TranslationNamespace.Navigation,
  TranslationNamespace.UnifiedNavigation,
]);
