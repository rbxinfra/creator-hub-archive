import type { FC } from 'react';
import { useRouter } from 'next/router';
import { DevToolbar } from '@rbx/dev-toolbar';
import codeowners from '@generated/dev-toolbar/codeowners.json';

const version = document.querySelector<HTMLMetaElement>('meta[name="version"]')?.content;

const CreatorHubDevToolbar: FC = () => {
  const { pathname } = useRouter();
  return (
    <DevToolbar
      route={pathname}
      version={version}
      codeowners={{ ownership: codeowners, pagesDir: 'apps/creator-hub/pages' }}
    />
  );
};

export default CreatorHubDevToolbar;
