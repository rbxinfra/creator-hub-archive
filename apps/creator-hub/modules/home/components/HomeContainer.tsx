import type { FunctionComponent } from 'react';
import React, { useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Router from 'next/router';
import { captureException } from '@sentry/nextjs';
import { useTranslation, withTranslation } from '@rbx/intl';
import { LinearProgress, makeStyles } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import useGetUserScreen from '@modules/react-query/creatorHome/useGetUserScreen';

const useStyles = makeStyles()((theme) => ({
  loading: {
    width: '50%',
    maxWidth: 250,
    margin: '250px auto',
  },
  // NOTE (jcountryman,06/28/23): Required to fix wonky padding in
  // modules/navigation/layout/components/Layout.styles.ts L51
  background: {
    height: '100%',
    width: 'calc(100% + 96px)',
    margin: '-48px',
    backgroundColor: theme.palette.surface[0],
    [theme.breakpoints.down('XLarge')]: {
      width: 'calc(100% + 64px)',
      margin: '-32px',
    },
    [theme.breakpoints.down('Medium')]: {
      width: 'calc(100% + 24px)',
      margin: '-12px',
    },
  },
  content: {
    margin: '48px',
    [theme.breakpoints.down('XLarge')]: {
      margin: '24px',
    },
  },
}));

const HomeLoadingIndicatorContent: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    classes: { loading },
  } = useStyles();
  const loadingClasses = useMemo(() => ({ root: loading }), [loading]);

  return (
    <LinearProgress
      classes={loadingClasses}
      title={tPendingTranslation(
        'Loading',
        'Aria label for loading states',
        translationKey('Label.Loading', TranslationNamespace.Creations),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      )}
    />
  );
};

const HomeLoadingIndicator = withTranslation(HomeLoadingIndicatorContent, [
  TranslationNamespace.Creations,
]);

const HomeLoadError: FunctionComponent<{ error: unknown }> = ({ error }) => {
  useEffect(() => {
    captureException(error, {
      tags: { module: 'home', operation: 'loadAuthenticatedHome' },
    });
  }, [error]);

  return <LoadError onReload={Router.reload} />;
};

// Loaded on demand so logged-out traffic on `/` can redirect to /landing without
// first downloading the authenticated Home feature graph.
const AuthenticatedHome = dynamic(() => import('./AuthenticatedHome'), {
  ssr: false,
  loading: ({ error }) => (error ? <HomeLoadError error={error} /> : <HomeLoadingIndicator />),
});

const HomeContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const { groups } = useGroups();
  const { user, status } = useAuthentication();
  const {
    classes: { background, content },
  } = useStyles();
  const { data: userScreen } = useGetUserScreen();

  const isUnauthenticatedUser =
    status === 'unauthenticated' ||
    status === 'moderated' ||
    status === 'error' ||
    status === 'logged-out';

  const redirectToLanding = isUnauthenticatedUser && process.env.buildTarget === 'global';

  useEffect(() => {
    if (redirectToLanding) {
      void Router.replace('/landing');
    }
  }, [redirectToLanding]);

  useEffect(() => {
    if (userScreen && !userScreen.isSuppressed) {
      void Router.replace('/landing');
    }
  }, [userScreen]);

  if (redirectToLanding) {
    return (
      <div className={background}>
        <div className={content}>
          <HomeLoadingIndicator />
        </div>
      </div>
    );
  }

  return (
    <div className={background}>
      <div className={content}>
        {user !== null && groups !== null ? (
          <AuthenticatedHome user={user} />
        ) : (
          <HomeLoadingIndicator />
        )}
      </div>
    </div>
  );
};

export default HomeContainer;
