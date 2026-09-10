import type { FC, ReactNode } from 'react';
import { useFlag } from '@rbx/flags';
import type { TFlag } from '@rbx/flags';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import getCreationsPageLayout from './getCreationsPageLayout';
import type { TCreationsPageLayoutOptions } from './getCreationsPageLayout';

type StaticFeatureFlaggedCreationsPageLayoutProps = {
  flag: TFlag<boolean>;
  layoutOptions: TCreationsPageLayoutOptions;
  page: ReactNode;
};

const StaticFeatureFlaggedCreationsPageLayout: FC<StaticFeatureFlaggedCreationsPageLayoutProps> = ({
  flag,
  layoutOptions,
  page,
}) => {
  const { ready, value: isEnabled } = useFlag(flag);
  const shouldShowPageChrome = ready && isEnabled;

  let pageContent: ReactNode;
  if (!ready) {
    pageContent = <PageLoading />;
  } else if (!isEnabled) {
    pageContent = <PageNotFound />;
  } else {
    pageContent = page;
  }

  return getCreationsPageLayout(pageContent, {
    ...layoutOptions,
    title: shouldShowPageChrome ? layoutOptions.title : undefined,
    beta: shouldShowPageChrome ? layoutOptions.beta : false,
    noBreadCrumbs: !shouldShowPageChrome || layoutOptions.noBreadCrumbs,
  });
};

type TStaticFeatureFlaggedCreationsPageLayoutOptions = TCreationsPageLayoutOptions & {
  flag: TFlag<boolean>;
};

export default function getStaticFeatureFlaggedCreationsPageLayout(
  page: ReactNode,
  options: TStaticFeatureFlaggedCreationsPageLayoutOptions,
) {
  const { flag, ...layoutOptions } = options;
  return (
    <StaticFeatureFlaggedCreationsPageLayout
      flag={flag}
      layoutOptions={layoutOptions}
      page={page}
    />
  );
}
