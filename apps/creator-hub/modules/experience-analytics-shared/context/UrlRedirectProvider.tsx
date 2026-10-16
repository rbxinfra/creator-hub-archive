'use memo';

import type { ParsedUrlQuery } from 'node:querystring';
import type { FC } from 'react';
import React, { useEffect } from 'react';
import { useRouter } from 'next/router';
import { parseUrl } from 'next/dist/shared/lib/router/utils/parse-url';
import type { TUrlRedirectSetting } from '../constants/urlRedirectSettings';
import urlRedirectSettings from '../constants/urlRedirectSettings';

const UrlRedirectProvider: FC<React.PropsWithChildren> = ({ children }) => {
  const router = useRouter();

  useEffect(() => {
    const matchedUrlRedirectSetting: TUrlRedirectSetting | undefined = urlRedirectSettings.find(
      (redirect) => redirect.oldUrl === router.pathname,
    );
    if (!matchedUrlRedirectSetting) {
      return;
    }

    const newUrl = matchedUrlRedirectSetting.getNewUrl(router.query);
    if (!newUrl) {
      return;
    }

    if (!matchedUrlRedirectSetting.preserveQueryParams) {
      void router.push(newUrl);
      return;
    }

    const parsedUrl = parseUrl(newUrl);
    const filteredRouterQuery = { ...router.query };
    matchedUrlRedirectSetting.queryParamsToIgnore?.forEach(
      (param) => delete filteredRouterQuery[param],
    );
    const query: ParsedUrlQuery = { ...parsedUrl.query, ...filteredRouterQuery };
    void router.push({ ...parsedUrl, query });
  }, [router]);

  return <>{children}</>;
};

export default UrlRedirectProvider;
