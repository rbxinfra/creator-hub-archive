import type { FC, ReactNode } from 'react';
import { FeedbackBanner } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useLocale from '@modules/charts-generic/context/useLocale';

type TSharedBannerProps = {
  variant: 'Emphasis';
  onDismiss: () => void;
  className: string;
  layout: 'Stacked' | 'Inline';
};

type TProps = {
  count: number;
  date: Date;
  actions: ReactNode;
  sharedBannerProps: TSharedBannerProps;
};

const AudienceReachAtRiskBanner: FC<TProps> = ({ count, date, actions, sharedBannerProps }) => {
  const { translate } = useTranslation();
  const locale = useLocale();

  return (
    // eslint-disable-next-line typescript/no-deprecated -- pre-existing FeedbackBanner usage, migrated separately
    <FeedbackBanner
      title={translate('Heading.ReachAtRisk')}
      description={translate('Description.ReachAtRiskCount', {
        count: count.toLocaleString(locale ?? undefined),
        date: date.toLocaleDateString(locale ?? undefined, {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }),
      })}
      actions={actions}
      severity='Warning'
      {...sharedBannerProps}
    />
  );
};

export default AudienceReachAtRiskBanner;
