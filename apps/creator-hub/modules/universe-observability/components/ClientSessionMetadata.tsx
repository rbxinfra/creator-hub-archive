import type { FC, ReactNode } from 'react';
import { Fragment, useMemo } from 'react';
import dynamic from 'next/dynamic';
import NextLink from 'next/link';
import { useFlag } from '@rbx/flags';
import { Button, Divider, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { isClientSessionDetailsV2Enabled as isClientSessionDetailsV2EnabledFlag } from '@generated/flags/creatorAnalytics';
import { enablePlayerSupport } from '@generated/flags/creatorGameops';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TriggerSheet from '@modules/charts-generic/components/TriggerSheet/TriggerSheet';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import CreatorDashboardLink from '@modules/miscellaneous/components/CreatorDashboardLink';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import useClientSessionMetadata from '../hooks/useClientSessionMetadata';
import type { ClientSession } from '../types/ClientSession';
import {
  formatClientSessionDeviceMemory,
  formatClientSessionDuration,
  formatClientSessionMemoryUsage,
  formatClientSessionMinFps,
  formatClientSessionOperatingSystem,
  formatClientSessionPlaceName,
  formatClientSessionPlaceVersion,
  formatClientSessionPlatform,
  formatClientSessionStartTime,
  formatClientSessionStartTimeUtc,
} from '../utils/clientSessionFormatters';
import ClientSessionStackedLines, {
  toFunnelProgressLine,
  toPlainLine,
} from './ClientSessionStackedLines';

const ClientSessionHeaderSourcesSheet = dynamic(() => import('./ClientSessionHeaderSourcesSheet'), {
  ssr: false,
});

type MetadataEntry = {
  readonly label: string;
  readonly value: ReactNode;
};

type ClientSessionMetadataProps = {
  readonly universeId: number;
  readonly sessionId: string | undefined;
};

const ClientSessionMetadata: FC<ClientSessionMetadataProps> = ({ universeId, sessionId }) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { data, isError, isLoading } = useClientSessionMetadata({ universeId, sessionId });
  const raqiTranslationDependencies = useRAQIV2TranslationDependencies();
  const { ready: isPlayerSupportFlagReady, value: isPlayerSupportEnabled } = useFlag(
    enablePlayerSupport,
    { universeId },
  );
  const shouldShowPlayerSupportRequests = isPlayerSupportFlagReady && isPlayerSupportEnabled;
  const { ready: isDetailsV2FlagReady, value: isDetailsV2Enabled } = useFlag(
    isClientSessionDetailsV2EnabledFlag,
    { universeId },
  );
  const closeLabel = translate(translationKey('Action.Close', TranslationNamespace.Controls));

  const viewDetailsLabel = tPendingTranslation(
    'View details',
    'Button label that opens a drawer with detailed metadata for a client session.',
    translationKey(
      'Action.ClientSessionMetadataViewDetails',
      TranslationNamespace.ServerManagement,
    ),
  );
  const viewServerLogsLabel = tPendingTranslation(
    'View server logs',
    'Button label that opens the game server logs for the server a client session ran on.',
    translationKey('Action.ClientSessionViewServerLogs', TranslationNamespace.ServerManagement),
  );
  const drawerTitle = tPendingTranslation(
    'Session details',
    'Heading for the drawer showing detailed metadata for a client session.',
    translationKey(
      'Heading.ClientSessionMetadataDrawerTitle',
      TranslationNamespace.ServerManagement,
    ),
  );
  const labels = useMemo(
    () => ({
      placeName: tPendingTranslation(
        'Place Name',
        'Label for the name of the place a client session ran in.',
        translationKey(
          'Label.ClientSessionMetadataPlaceName',
          TranslationNamespace.ServerManagement,
        ),
      ),
      placeVersion: tPendingTranslation(
        'Place Version',
        'Label for the version of the place a client session ran in.',
        translationKey(
          'Label.ClientSessionMetadataPlaceVersion',
          TranslationNamespace.ServerManagement,
        ),
      ),
      clientVersion: tPendingTranslation(
        'Client Version',
        'Label for the Roblox client version a client session ran on.',
        translationKey(
          'Label.ClientSessionMetadataClientVersion',
          TranslationNamespace.ServerManagement,
        ),
      ),
      startTime: tPendingTranslation(
        'Start Time',
        'Label for when a client session started.',
        translationKey(
          'Label.ClientSessionMetadataStartTime',
          TranslationNamespace.ServerManagement,
        ),
      ),
      duration: tPendingTranslation(
        'Session Duration',
        'Label for how long a client session lasted.',
        translationKey(
          'Label.ClientSessionMetadataDuration',
          TranslationNamespace.ServerManagement,
        ),
      ),
      minFps: tPendingTranslation(
        'Min FPS',
        'Label for the lowest frames per second during a client session.',
        translationKey('Label.ClientSessionMetadataMinFps', TranslationNamespace.ServerManagement),
      ),
      memoryUsage: tPendingTranslation(
        'Max memory usage',
        'Column heading for the peak memory usage reached during a client session.',
        translationKey(
          'Label.ClientSessionBrowserMaxMemoryUsage',
          TranslationNamespace.ServerManagement,
        ),
      ),
      platform: tPendingTranslation(
        'Platform',
        'Label for the device platform of a client session.',
        translationKey(
          'Label.ClientSessionMetadataPlatform',
          TranslationNamespace.ServerManagement,
        ),
      ),
      operatingSystem: tPendingTranslation(
        'Operating System',
        'Label for the device operating system of a client session.',
        translationKey(
          'Label.ClientSessionMetadataOperatingSystem',
          TranslationNamespace.ServerManagement,
        ),
      ),
      deviceMemory: tPendingTranslation(
        'Device Memory',
        'Label for the total device memory of a client session.',
        translationKey(
          'Label.ClientSessionMetadataDeviceMemory',
          TranslationNamespace.ServerManagement,
        ),
      ),
      largestFunnelStep: tPendingTranslation(
        'Largest funnel step completed',
        'Filter for the furthest funnel step a client session completed.',
        translationKey('Label.LargestFunnelStepCompleted', TranslationNamespace.ServerManagement),
      ),
      customEvents: tPendingTranslation(
        'Contains custom events',
        'Filter for client sessions that include selected custom events.',
        translationKey('Label.ContainsCustomEvents', TranslationNamespace.ServerManagement),
      ),
      playerSupportRequests: tPendingTranslation(
        'Player support requests',
        'Label for player support requests filed during a client session.',
        translationKey(
          'Label.ClientSessionMetadataPlayerSupportRequests',
          TranslationNamespace.ServerManagement,
        ),
      ),
    }),
    [tPendingTranslation],
  );

  const buildEntries = (metadata: ClientSession | undefined): readonly MetadataEntry[] => {
    if (!metadata) {
      return [];
    }

    const localStartTime = formatClientSessionStartTime(
      metadata.startedTime,
      raqiTranslationDependencies,
    );
    const utcStartTime = formatClientSessionStartTimeUtc(
      metadata.startedTime,
      raqiTranslationDependencies,
    );

    return [
      {
        label: labels.placeName,
        value: formatClientSessionPlaceName(metadata.placeName, raqiTranslationDependencies),
      },
      {
        label: labels.placeVersion,
        value: formatClientSessionPlaceVersion(metadata.placeVersion, raqiTranslationDependencies),
      },
      {
        label: labels.clientVersion,
        value:
          metadata.clientRobloxVersion ??
          translate(translationKey('Label.NoData', TranslationNamespace.Analytics)),
      },
      {
        label: labels.startTime,
        value:
          metadata.startedTime == null ? (
            localStartTime
          ) : (
            <Tooltip position='top-center' title={utcStartTime}>
              <TooltipTrigger className='bg-none stroke-none padding-none cursor-help [font:inherit] [color:inherit]'>
                <time dateTime={metadata.startedTime.toISOString()}>{localStartTime}</time>
              </TooltipTrigger>
            </Tooltip>
          ),
      },
      {
        label: labels.duration,
        value: formatClientSessionDuration(
          metadata.durationMilliseconds,
          raqiTranslationDependencies,
        ),
      },
      {
        label: labels.minFps,
        value: formatClientSessionMinFps(metadata.minFps, raqiTranslationDependencies),
      },
      {
        label: labels.memoryUsage,
        value: formatClientSessionMemoryUsage(
          metadata.clientUsedMemoryMegabytes,
          raqiTranslationDependencies,
        ),
      },
      {
        label: labels.platform,
        value: formatClientSessionPlatform(metadata.platform, raqiTranslationDependencies),
      },
      {
        label: labels.operatingSystem,
        value: formatClientSessionOperatingSystem(metadata.os, raqiTranslationDependencies),
      },
      {
        label: labels.deviceMemory,
        value: formatClientSessionDeviceMemory(
          metadata.clientDeviceRamMegabytes,
          raqiTranslationDependencies,
        ),
      },
      ...(metadata.funnelProgresses.length > 0
        ? [
            {
              label: labels.largestFunnelStep,
              value: (
                <ClientSessionStackedLines
                  lines={metadata.funnelProgresses.map(toFunnelProgressLine)}
                />
              ),
            },
          ]
        : []),
      ...(metadata.customEventNames.length > 0
        ? [
            {
              label: labels.customEvents,
              value: (
                <ClientSessionStackedLines lines={metadata.customEventNames.map(toPlainLine)} />
              ),
            },
          ]
        : []),
      ...(shouldShowPlayerSupportRequests && metadata.playerSupportRequestIds.length > 0
        ? [
            {
              label: labels.playerSupportRequests,
              value: metadata.playerSupportRequestIds.map((id, index) => (
                <Fragment key={id}>
                  {index > 0 && <span>, </span>}
                  <CreatorDashboardLink
                    href={dashboard.getPlayerSupportUrl(universeId, id)}
                    target='_blank'>
                    {id}
                  </CreatorDashboardLink>
                </Fragment>
              )),
            },
          ]
        : []),
    ];
  };

  if (!sessionId || isError) {
    return null;
  }

  const entries = buildEntries(data);

  return (
    <div className='flex flex-col items-stretch medium:flex-row medium:items-center gap-small'>
      {isDetailsV2FlagReady && isDetailsV2Enabled && (
        <ClientSessionHeaderSourcesSheet universeId={universeId} sessionId={sessionId} />
      )}
      {isDetailsV2FlagReady && !isDetailsV2Enabled && data != null && (
        <Button asChild variant='Emphasis' size='Medium'>
          <NextLink
            href={dashboard.getServerManagementDetailsUrl(
              universeId,
              data.placeId,
              data.jobId,
              true,
              data.startedTime.getTime(),
              data.durationMilliseconds == null
                ? undefined
                : data.startedTime.getTime() + data.durationMilliseconds,
            )}
            target='_blank'
            rel='noopener noreferrer'>
            {viewServerLogsLabel}
          </NextLink>
        </Button>
      )}
      <TriggerSheet
        buttonLabel={viewDetailsLabel}
        closeLabel={closeLabel}
        title={drawerTitle}
        isLoading={isLoading}>
        <div className='flex flex-col gap-large padding-large'>
          {entries.map(({ label, value }, index) => (
            <Fragment key={label}>
              {index > 0 && <Divider orientation='horizontal' />}
              <div className='flex items-start justify-between gap-medium'>
                <span className='min-width-0 grow-1 shrink-1 basis-0 text-body-medium content-muted'>
                  {label}
                </span>
                <span className='shrink-0 max-width-[60%] min-width-0 text-label-medium content-emphasis text-align-x-right padding-top-xsmall'>
                  {value}
                </span>
              </div>
            </Fragment>
          ))}
        </div>
      </TriggerSheet>
    </div>
  );
};

export default withNamespaceSwitchedTranslation(ClientSessionMetadata, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.ServerManagement,
]);
