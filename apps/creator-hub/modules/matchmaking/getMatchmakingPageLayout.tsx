import type { ParsedUrlQuery } from 'node:querystring';
import type { ReactNode } from 'react';
import { Translate } from '@rbx/intl';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import UniversePlacesProvider from './providers/UniversePlacesProvider';

export default function getMatchmakingPageLayout(
  page: ReactNode,
  context?: { title?: ReactNode } | { query: ParsedUrlQuery },
) {
  const title = context && 'title' in context ? context.title : undefined;

  return getCreationsPageLayout(<UniversePlacesProvider>{page}</UniversePlacesProvider>, {
    title: title ?? (
      <Translate
        namespace='CreatorDashboard.Navigation'
        translationKey='Heading.CustomMatchmaking'
      />
    ),
  });
}
