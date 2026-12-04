import { useEffect, useRef, type ReactNode } from 'react';
import { useRouter } from 'next/router';
import { AccountStatusEnum } from '@rbx/client-rights/v1';
import { useFlag } from '@rbx/flags';
import { isUnifiedMatchesEnabled } from '@generated/flags/contentLicensing';
import { PageLoading } from '@modules/miscellaneous/components';
import { useCurrentAccountContext } from '../components/AccountProvider';

interface UnifiedMatchesLegacyRedirectProps {
  children: ReactNode;
  getRedirectHref: (tab: string | string[] | undefined) => string;
}

const UnifiedMatchesLegacyRedirect = ({
  children,
  getRedirectHref,
}: UnifiedMatchesLegacyRedirectProps) => {
  const router = useRouter();
  const hasRedirected = useRef(false);
  const { account } = useCurrentAccountContext();
  const { ready, value: isEnabled } = useFlag(isUnifiedMatchesEnabled);
  const shouldRedirect =
    ready && isEnabled && router.isReady && account?.status === AccountStatusEnum.Verified;

  useEffect(() => {
    if (!shouldRedirect || hasRedirected.current) {
      return;
    }

    hasRedirected.current = true;
    void router.replace(getRedirectHref(router.query.tab));
  }, [getRedirectHref, router, shouldRedirect]);

  if (!ready || !router.isReady || shouldRedirect) {
    return <PageLoading />;
  }

  return children;
};

export default UnifiedMatchesLegacyRedirect;
