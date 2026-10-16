import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { docs } from '@modules/miscellaneous/urls/creatorHub';
import { AntiCheatEvents, AntiCheatView } from '../antiCheatConstants';
import {
  mapTrustLevels,
  type AntiCheatTrustLevel,
  type BlockedTrustLevels,
} from '../antiCheatTrustLevels';
import {
  DEFAULT_ANTI_CHEAT_IMPACT_DATE_RANGE,
  getAntiCheatImpactDateWindow,
  type AntiCheatImpactDateRange,
} from '../impact/antiCheatImpactDateRange';
import {
  DEFAULT_ANTI_CHEAT_OPERATING_SYSTEMS,
  type AntiCheatOperatingSystem,
} from '../impact/antiCheatImpactOperatingSystem';
import AntiCheatImpactChart from './AntiCheatImpactChart';
import AntiCheatImpactFilters from './AntiCheatImpactFilters';
import AntiCheatPageHeader from './AntiCheatPageHeader';
import AntiCheatTrustLevelSelect, { type IncludedTrustLevels } from './AntiCheatTrustLevelSelect';

const ALL_TRUST_LEVELS_INCLUDED: IncludedTrustLevels = mapTrustLevels(() => true);

type AntiCheatV1ViewProps = {
  universeId: number;
};

/**
 * V1: an API-only breakdown of how much each device trust level contributes to DAU and revenue.
 * Creators act on trust levels in their own Luau code through the Device Integrity API, so the
 * trust level dropdown only chooses which levels the breakdown includes and saves nothing.
 */
const AntiCheatV1View: FC<AntiCheatV1ViewProps> = ({ universeId }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const [dateRange, setDateRange] = useState<AntiCheatImpactDateRange>(
    DEFAULT_ANTI_CHEAT_IMPACT_DATE_RANGE,
  );
  const dateWindow = useMemo(() => getAntiCheatImpactDateWindow(dateRange), [dateRange]);
  const [operatingSystems, setOperatingSystems] = useState<readonly AntiCheatOperatingSystem[]>(
    DEFAULT_ANTI_CHEAT_OPERATING_SYSTEMS,
  );
  const [includedTrustLevels, setIncludedTrustLevels] = useState(ALL_TRUST_LEVELS_INCLUDED);
  // The shared chart calculations leave out "blocked" levels, which here are the excluded ones.
  const blockedTrustLevels = useMemo(
    (): BlockedTrustLevels => mapTrustLevels((level) => !includedTrustLevels[level]),
    [includedTrustLevels],
  );

  const description = tPendingTranslation(
    'See how much each device trust level contributes to your daily active users and revenue.',
    'Description at the top of the anti-cheat page, which breaks down daily active users and revenue by device trust level.',
    translationKey('Description.AntiCheatImpactCalculator', TranslationNamespace.AntiCheat),
  );
  const apiOnlyNotice = tPendingTranslation(
    'This page shows how players on each device trust level contributed to your experience.',
    'Notice explaining that the anti-cheat page reports past player data by device trust level.',
    translationKey('Message.AntiCheatApiOnlyNotice', TranslationNamespace.AntiCheat),
  );
  const viewApiDocs = tPendingTranslation(
    'View API docs',
    'Link that opens the documentation for the Device Trust API.',
    translationKey('Action.ViewApiDocs', TranslationNamespace.AntiCheat),
  );
  const breakdownHeading = tPendingTranslation(
    'Trust level breakdown',
    'Section heading for the chart and table that break down daily active users and revenue by device trust level.',
    translationKey('Heading.ImpactEstimate', TranslationNamespace.AntiCheat),
  );

  useEffect(() => {
    unifiedLogger.logImpressionEvent({
      eventName: AntiCheatEvents.PAGE_IMPRESSION_EVENT,
      parameters: { universeId: universeId.toString(), view: AntiCheatView.ImpactCalculator },
    });
  }, [unifiedLogger, universeId]);

  const handleDateRangeChange = useCallback(
    (nextDateRange: AntiCheatImpactDateRange) => {
      setDateRange(nextDateRange);
      unifiedLogger.logClickEvent({
        eventName: AntiCheatEvents.DATE_RANGE_CLICK_EVENT,
        parameters: {
          universeId: universeId.toString(),
          view: AntiCheatView.ImpactCalculator,
          dateRange: nextDateRange,
        },
      });
    },
    [unifiedLogger, universeId],
  );

  const handleOperatingSystemsChange = useCallback(
    (nextOperatingSystems: AntiCheatOperatingSystem[]) => {
      setOperatingSystems(nextOperatingSystems);
      unifiedLogger.logClickEvent({
        eventName: AntiCheatEvents.OS_FILTER_CLICK_EVENT,
        parameters: {
          universeId: universeId.toString(),
          view: AntiCheatView.ImpactCalculator,
          operatingSystems: nextOperatingSystems.join(','),
        },
      });
    },
    [unifiedLogger, universeId],
  );

  const handleApiDocsClick = useCallback(() => {
    unifiedLogger.logClickEvent({
      eventName: AntiCheatEvents.API_DOCS_CLICK_EVENT,
      parameters: { universeId: universeId.toString() },
    });
  }, [unifiedLogger, universeId]);

  const handleIncludedTrustLevelsChange = useCallback(
    (value: IncludedTrustLevels, changedLevels: AntiCheatTrustLevel[]) => {
      setIncludedTrustLevels(value);
      changedLevels.forEach((trustLevel) => {
        unifiedLogger.logClickEvent({
          eventName: AntiCheatEvents.INCLUDE_TRUST_LEVEL_CLICK_EVENT,
          parameters: {
            universeId: universeId.toString(),
            view: AntiCheatView.ImpactCalculator,
            trustLevel,
            isIncluded: value[trustLevel].toString(),
          },
        });
      });
    },
    [unifiedLogger, universeId],
  );

  return (
    <div className='width-full gap-xlarge flex flex-col'>
      <AntiCheatPageHeader description={description} />
      <Alert
        variant='Feedback'
        severity='Info'
        hasCloseAffordance={false}
        primaryActionLabel={viewApiDocs}
        primaryActionLinkTarget={
          <a
            href={docs.getIntegrityServiceReferenceUrl()}
            target='_blank'
            rel='noopener noreferrer'
            onClick={handleApiDocsClick}>
            {viewApiDocs}
          </a>
        }>
        {apiOnlyNotice}
      </Alert>
      <section className='gap-large flex flex-col'>
        <h2 className='content-emphasis text-heading-medium'>{breakdownHeading}</h2>
        <AntiCheatImpactFilters
          dateRange={dateRange}
          onDateRangeChange={handleDateRangeChange}
          operatingSystems={operatingSystems}
          onOperatingSystemsChange={handleOperatingSystemsChange}
        />
        <AntiCheatImpactChart
          universeId={universeId}
          blockedTrustLevels={blockedTrustLevels}
          dateWindow={dateWindow}
          operatingSystems={operatingSystems}
          view={AntiCheatView.ImpactCalculator}
          chartControl={
            <AntiCheatTrustLevelSelect
              value={includedTrustLevels}
              onChange={handleIncludedTrustLevelsChange}
            />
          }
        />
      </section>
    </div>
  );
};

// Load every namespace this view and its children read. The analytics chart helpers read the
// Analytics namespace, the filter sheet reads Controls, and nested withTranslation calls would
// replace rather than add namespaces.
export default withTranslation(AntiCheatV1View, [
  TranslationNamespace.AntiCheat,
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
]);
