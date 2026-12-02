import type { FunctionComponent } from 'react';
import React, { useEffect, useState } from 'react';
import Router from 'next/router';
import { captureException } from '@sentry/nextjs';
import type { TLoginArgs } from '@rbx/auth';
import { useRobloxAuthentication } from '@rbx/auth';
import { usePolyfills } from '@rbx/polyfills/deferred';
import { getWebViewLoadingStyles } from '@rbx/studio-webview';
import { LinearProgress, makeStyles } from '@rbx/ui';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { creatorHub } from '@modules/miscellaneous/urls';

const useStyles = makeStyles()((theme) => ({
  loading: {
    width: '50%',
    maxWidth: 250,
    margin: '250px auto',
  },
  background: {
    // Apply specific styles when in a Studio WebView
    ...getWebViewLoadingStyles(),
    height: '100%',
    width: '100%',
    margin: '0',
  },
  content: {
    '.studio-webview &': {
      alignItems: 'center',
      display: 'flex',
      height: '100%',
    },
    maxWidth: 1500,
    width: '100%',
    margin: 'auto',
    padding: 32,
    [theme.breakpoints.down('XLarge')]: {
      padding: 24,
    },
  },
}));

interface AuthenticatedProps {
  /**
   * Page-specific sign-in arguments, read when sign-in starts. Pass a stable function; other pages keep the default.
   */
  getLoginArgs?: () => TLoginArgs | undefined;
}

const Authenticated: FunctionComponent<React.PropsWithChildren<AuthenticatedProps>> = ({
  children,
  getLoginArgs,
}) => {
  const {
    classes: { loading, content, background },
  } = useStyles();
  const { status, user, login } = useRobloxAuthentication();
  // Gated here, not in `_app`: the loading state below renders on both the server and the
  // first client render, so old browsers don't hydration-mismatch into a full remount.
  const polyfillsReady = usePolyfills();
  const [loginFailed, setLoginFailed] = useState(false);

  useEffect(() => {
    if (process.env.buildTarget === 'luobu' && status === 'moderated') {
      void Router.push('/moderated');
    }

    if (status === 'unauthenticated') {
      login(getLoginArgs?.()).catch((error: unknown) => {
        captureException(error);
        setLoginFailed(true);
      });
    }

    if (status === 'logged-out') {
      void Router.push(creatorHub.getUrl());
    }
  }, [getLoginArgs, login, status]);

  const loadingState = (
    <div className={background}>
      <div className={content}>
        {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing; no registered key, and this renders before translations are ready */}
        <LinearProgress classes={{ root: loading }} title='loading' />
      </div>
    </div>
  );

  if (status === 'initial' || status === 'loading' || !polyfillsReady) {
    return loadingState;
  }

  if (status === 'error' || loginFailed) {
    return (
      <div className={background}>
        <div className={content}>
          <LoadError
            onReload={() => {
              Router.reload();
            }}
          />
        </div>
      </div>
    );
  }

  // Moderated users keep the existing behavior: the page renders behind the
  // moderation overlay mounted in `_app`.
  if (status === 'moderated') {
    return <>{children}</>;
  }

  // Keep protected content unmounted until authentication succeeds.
  // Also require a user to handle logout clearing the auth store.
  if (status !== 'success' || user === null) {
    return loadingState;
  }

  return <>{children}</>;
};

export default Authenticated;
