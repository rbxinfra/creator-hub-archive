import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { ChartColor } from '@rbx/analytics-ui';
import type {
  HydratedAgreementWithHydratedTargetsResponse,
  LicenseResponse,
  ListingResponse,
} from '@rbx/client-content-licensing-api/v1';
import { AgreementStatus } from '@rbx/client-content-licensing-api/v1';
import type { RobloxApiDevelopModelsUniverseModel } from '@rbx/client-develop/v1';
import type { IPFamily } from '@rbx/client-rights/v1';
import { getPrettifiedNumber, number } from '@rbx/core';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ThumbnailTypes } from '@rbx/thumbnails';
import { Typography, Grid } from '@rbx/ui';
import { PageLoading } from '@modules/miscellaneous/components';
import IpLoadError from '../../../components/error/IpLoadError';
import AmDivider from '../../components/AmDivider';
import OverviewCard from '../../components/OverviewCard';
import { NO_GAME_FOUND_FOR_ID, useDebouncedGameDetails } from '../hooks/games';
import RevenueShareChart from './RevenueShareChart';
import RevSplitRow from './RevSplitRow';

interface AgreementDetailsAnalyticsProps {
  /** Absent for licenses that do not target a universe, e.g. Avatar Marketplace. */
  universe?: RobloxApiDevelopModelsUniverseModel;
  ipFamily: IPFamily;
  ipListing: ListingResponse;
  license: LicenseResponse;
  agreement: HydratedAgreementWithHydratedTargetsResponse;
  transactionsCard: React.ReactNode;
}

const UNIVERSE_SPLIT_CHART_COLOR = ChartColor.Purple;
const IP_FAMILY_SPLIT_CHART_COLOR = ChartColor.Green2;

const AgreementDetailsAnalytics: FunctionComponent<AgreementDetailsAnalyticsProps> = ({
  universe,
  ipFamily,
  ipListing,
  license,
  agreement,
  transactionsCard,
}) => {
  const { translate } = useTranslation();
  const { data: gameData, isPending, isError } = useDebouncedGameDetails(universe?.id);

  const revenueShares = useMemo(() => {
    if (!license || !universe || !ipFamily) {
      return [];
    }
    // Use double == to check for null or undefined
    if (license.royaltyRate == null || universe.name == null || ipFamily.name == null) {
      return [];
    }

    const iphSpliltPercentage = license.royaltyRate;
    return [
      {
        splitName: universe.name,
        percentage: 100 - iphSpliltPercentage,
        color: UNIVERSE_SPLIT_CHART_COLOR,
      },
      {
        splitName: ipFamily.name,
        percentage: iphSpliltPercentage,
        color: IP_FAMILY_SPLIT_CHART_COLOR,
      },
    ];
  }, [license, ipFamily, universe]);

  if (universe && isPending) {
    return <PageLoading />;
  }

  if (universe && (isError || gameData === NO_GAME_FOUND_FOR_ID)) {
    return <IpLoadError />;
  }

  const visits = gameData != null && gameData !== NO_GAME_FOUND_FOR_ID ? (gameData.visits ?? 0) : 0;

  return (
    <>
      <div className='grid gap-medium [grid-template-columns:minmax(0,1fr)] medium:[grid-template-columns:repeat(3,minmax(0,576px))]'>
        {universe && (
          <>
            <OverviewCard
              heading={translate('Heading.DAU')}
              subheading={translate('Label.AvgL7DAU')}>
              <div className='inline-flex items-center gap-small text-heading-medium content-emphasis'>
                <Icon name='icon-regular-three-people' size='Large' />
                <span>
                  {getPrettifiedNumber(
                    Math.floor(
                      agreement.agreementTargets?.[0].universeMetrics?.averageDau7Day ?? 0,
                    ),
                    number.suffixNames.withPlus,
                  )}
                </span>
              </div>
            </OverviewCard>

            <OverviewCard
              heading={translate('Heading.Visits')}
              subheading={translate('Label.NumberExperienceVisitors')}>
              <div className='inline-flex items-center gap-small text-heading-medium content-emphasis'>
                <Icon name='icon-regular-three-people' size='Large' />
                <span>{getPrettifiedNumber(visits, number.suffixNames.withPlus)}</span>
              </div>
            </OverviewCard>
          </>
        )}

        <span className='[display:contents]'>{transactionsCard}</span>
      </div>

      {universe && agreement.status === AgreementStatus.Active && agreement.enableMonetization && (
        <>
          <AmDivider />

          <Grid container>
            <Grid item container Medium={12} Large={3} direction='column' spacing={2}>
              <Grid item>
                <Typography variant='h6'>{translate('Label.RevenueShare')}</Typography>
              </Grid>
              <Grid item>
                <RevSplitRow
                  color={UNIVERSE_SPLIT_CHART_COLOR}
                  splitName={universe.name ?? ''}
                  assetId={universe.id ?? 0}
                  assetThumbnailType={ThumbnailTypes.gameIcon}
                  percentage={revenueShares[0].percentage}
                />
              </Grid>
              <Grid item>
                <RevSplitRow
                  color={IP_FAMILY_SPLIT_CHART_COLOR}
                  splitName={ipFamily.name ?? ''}
                  assetId={ipListing.thumbnailAssetIds?.[0] ?? 0}
                  assetThumbnailType={ThumbnailTypes.assetThumbnail}
                  percentage={revenueShares[1].percentage}
                />
              </Grid>
            </Grid>

            <Grid item Medium={12} Large={9}>
              <RevenueShareChart revenueShares={revenueShares} />
            </Grid>
          </Grid>
        </>
      )}
    </>
  );
};

export default AgreementDetailsAnalytics;
