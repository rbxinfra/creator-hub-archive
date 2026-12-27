import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';
import { Link, Typography } from '@rbx/ui';
import { externalLinks } from '@modules/navigation/footer/constants/externalLinkConstants';

const TermsOfServiceLabel: FunctionComponent<React.PropsWithChildren> = () => {
  const { translateHTML } = useTranslation();
  return (
    <Typography color='secondary'>
      {translateHTML('Label.AgreeToTermsOfService', [
        {
          opening: 'TOSLinkStart',
          closing: 'TOSLinkEnd',
          content(chunks) {
            return (
              <Link href={externalLinks.termsOfServiceURL} target='_blank'>
                {chunks}
              </Link>
            );
          },
        },
      ])}
    </Typography>
  );
};

export default TermsOfServiceLabel;
