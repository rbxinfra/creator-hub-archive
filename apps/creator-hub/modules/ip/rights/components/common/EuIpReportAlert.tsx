import type { FunctionComponent } from 'react';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Alert, Link } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/**
 * Informs rights holders to use the EU DSA email alias instead of this form.
 */
const EuIpReportAlert: FunctionComponent = () => {
  const { ready, translateHTML } = useTranslation();

  if (!ready) {
    return null;
  }

  return (
    <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
      <span className='min-width-0 width-full'>
        {translateHTML('Label.EUIPReportAlert', [
          {
            opening: 'mailtoLinkStart',
            closing: 'mailtoLinkEnd',
            content: (chunks) => (
              <Link href='mailto:dsa-ip-reporting@roblox.com' variant='Inline' underline='always'>
                {chunks}
              </Link>
            ),
          },
          {
            opening: 'hcaLinkStart',
            closing: 'hcaLinkEnd',
            content: (chunks) => (
              <Link
                href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/production/publishing/dsa-ip-reporting`}
                target='_blank'
                variant='Inline'
                underline='always'>
                {chunks}
              </Link>
            ),
          },
        ])}
      </span>
    </Alert>
  );
};

export default withTranslation(EuIpReportAlert, [TranslationNamespace.RightsPortal]);
