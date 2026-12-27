import type { FunctionComponent } from 'react';
import NextLink from 'next/link';
import { Button } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type TShareLinkPageActionsProps = {
  onCreateLink: VoidFunction;
  analyticsUrl: string;
};

const ShareLinkPageActions: FunctionComponent<TShareLinkPageActionsProps> = ({
  onCreateLink,
  analyticsUrl,
}) => {
  const { translate } = useTranslation();
  return (
    <>
      <Button asChild variant='Standard' size='Medium'>
        <NextLink href={analyticsUrl}>{translate('Action.ViewAnalytics')}</NextLink>
      </Button>
      <Button variant='Emphasis' size='Medium' onClick={onCreateLink}>
        {translate('Action.CreateLink')}
      </Button>
    </>
  );
};

export default withTranslation(ShareLinkPageActions, [TranslationNamespace.ShareLinksManagement]);
