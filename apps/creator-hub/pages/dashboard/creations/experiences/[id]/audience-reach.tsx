import { useEffect, type FC, type ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const AudienceReachTitle: FC = withTranslation(() => {
  const { translate } = useTranslation();
  return <Typography variant='h1'>{translate('Heading.AudienceReach')}</Typography>;
}, [TranslationNamespace.AudienceReach]);

/** Legacy `/audience-reach` route: Manage Audience lives at `/manage-audience`. */
const AudienceReachPageRoute: NextLayoutPage = () => {
  const router = useRouter();

  useEffect(() => {
    if (!router.isReady) {
      return;
    }

    const { id, ...query } = router.query;
    if (typeof id !== 'string') {
      return;
    }

    void router.replace({
      pathname: `/dashboard/creations/experiences/${id}/manage-audience`,
      query,
    });
  }, [router]);

  return <PageLoading />;
};

AudienceReachPageRoute.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, { title: <AudienceReachTitle /> });
AudienceReachPageRoute.loggerConfig = { rosId: RosTeams.GameOperations };

export default AudienceReachPageRoute;
