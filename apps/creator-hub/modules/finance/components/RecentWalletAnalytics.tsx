import React from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import LineChartIllustrationDark from '../images/line_chart_dark.svg';
import LineChartIllustrationLight from '../images/line_chart_light.svg';
import RecentIncomingOutgoingChart from './analytics/RecentIncomingOutgoingChart';
import EmptyStatePanel, { svgHref } from './EmptyStatePanel';
import OverviewSectionHeading from './OverviewSectionHeading';

type RecentWalletAnalyticsProps = {
  /** Shows only the empty state, without requesting analytics. */
  placeholderOnly?: boolean;
};

/** "Analytics in last 7 days" overview section, shared by the active and matured overviews. */
const RecentWalletAnalytics: React.FC<RecentWalletAnalyticsProps> = ({
  placeholderOnly = false,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const emptyState = (
    <EmptyStatePanel
      body={tPendingTranslation(
        'Once you start earning or spending, your charts will appear here.',
        'Empty state shown before Roblox Wallet analytics are available.',
        translationKey('Description.EmptyWalletAnalytics', TranslationNamespace.Wallet),
      )}
      illustrationLightSrc={svgHref(LineChartIllustrationLight)}
      illustrationDarkSrc={svgHref(LineChartIllustrationDark)}
      illustrationAlt=''
    />
  );

  return (
    <div className='flex width-full flex-col gap-xxlarge'>
      <OverviewSectionHeading
        href='/dashboard/finance/analytics'
        title={tPendingTranslation(
          'Analytics in last 7 days',
          'Heading for recent Roblox Wallet analytics.',
          translationKey('Heading.WalletAnalytics', TranslationNamespace.Wallet),
        )}
      />
      {placeholderOnly ? emptyState : <RecentIncomingOutgoingChart emptyState={emptyState} />}
    </div>
  );
};

export default RecentWalletAnalytics;
