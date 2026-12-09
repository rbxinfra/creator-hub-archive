import React, { useId, type FC, type ReactNode } from 'react';
import type { TFlagItem } from '@rbx/flags/overrides';
import { Button, Divider, Icon, Link, StatusIndicator } from '@rbx/foundation-ui';
import { DemoBadge } from './DemoBadge';
import { demoData } from './demoData';
import { flagKey } from './flagItems';
import { FlagOverrideRow } from './FlagOverrideRow';
import { monoStyle, threeColumns } from './inlineStyles';
import { labels } from './labels';
import { formatLabel, statusContentClasses, statusRank } from './status';
import type { DevToolbarProps, ToolbarFlags, ToolbarMetric } from './types';
import { useRecentlyChangedFlags } from './useRecentlyChangedFlags';
import { VerticalDivider } from './VerticalDivider';

const segmentClasses = ['bg-system-success', 'bg-system-warning', 'bg-system-alert'] as const;

function pageOwnership(route: string, codeowners: DevToolbarProps['codeowners']) {
  if (!codeowners) {
    return undefined;
  }
  const { ownership, pagesDir } = codeowners;
  const prefix = `${pagesDir}/`;
  // A Next.js pages-router file's route template: `creations/[id]/index.tsx` → `/creations/[id]`.
  const sourcePath = Object.keys(ownership.files).find(
    (file) =>
      file.startsWith(prefix) &&
      (`/${file
        .slice(prefix.length)
        .replace(/\.(tsx?|jsx?)$/, '')
        .replace(/(^|\/)index$/, '')}`.replace(/\/$/, '') || '/') === route,
  );
  if (sourcePath === undefined) {
    return undefined;
  }
  const index = ownership.files[sourcePath];
  const rule = index === null || index === undefined ? undefined : ownership.rules[index];
  return { sourcePath, rule };
}

// A step up from the muted captions beneath it, so headers don't read as more caption text.
export const SectionLabel: FC<{ children: ReactNode }> = ({ children }) => (
  <span className='text-caption-medium content-default'>{children}</span>
);

const MetricCard: FC<{ metric: ToolbarMetric }> = ({ metric }) => {
  const active = statusRank[metric.status];
  return (
    <div className='flex flex-col gap-xxsmall padding-medium bg-surface-200 radius-medium stroke-thin stroke-default min-width-0'>
      <span className='text-caption-small content-muted'>{metric.name}</span>
      <span className={`text-heading-small ${statusContentClasses[metric.status]}`}>
        {metric.value}
      </span>
      <span className='text-caption-small content-muted'>{metric.target}</span>
      {/* Light only the band the value falls in; earlier bands stay faint for scale. */}
      <div className='grid gap-xxsmall margin-top-small' style={threeColumns} aria-hidden='true'>
        {segmentClasses.map((className, index) => (
          <span
            key={className}
            className={`height-100 radius-circle ${index <= active ? className : 'bg-shift-300'}`}
            style={index < active ? { opacity: 0.35 } : undefined}
          />
        ))}
      </div>
    </div>
  );
};

const Fact: FC<{ label: string; demo?: boolean; children: ReactNode }> = ({
  label,
  demo,
  children,
}) => (
  <div className='flex flex-col gap-xxsmall grow min-width-0'>
    <span className='flex items-center gap-xsmall'>
      <SectionLabel>{label}</SectionLabel>
      {demo && <DemoBadge />}
    </span>
    <span className='flex items-center gap-xsmall text-body-small content-emphasis'>
      {children}
    </span>
  </div>
);

// Enough to answer "what have I changed here?" without crowding the summary.
const MAX_SUMMARY_FLAGS = 3;

const OverriddenFlags: FC<{
  flags: ToolbarFlags;
  overridden: readonly TFlagItem[];
  onOpenFlags: () => void;
}> = ({ flags, overridden, onOpenFlags }) => {
  const { recordFlagChange } = useRecentlyChangedFlags();
  return (
    <div className='flex flex-col gap-xsmall'>
      <div className='flex items-center justify-between gap-small'>
        <SectionLabel>
          {formatLabel(labels.flagsSection, { count: overridden.length })}
        </SectionLabel>
        <Button size='XSmall' variant='Link' onClick={onOpenFlags}>
          {formatLabel(labels.allFlags, { count: flags.items.length })}
        </Button>
      </div>
      {overridden.length === 0 ? (
        <span className='text-body-small content-muted'>{labels.noOverrides}</span>
      ) : (
        <div>
          {overridden.slice(0, MAX_SUMMARY_FLAGS).map((item, index) => (
            <FlagOverrideRow
              key={flagKey(item.metadata)}
              divided={index > 0}
              item={item}
              contexts={flags.contexts}
              onOverrideChange={recordFlagChange}
            />
          ))}
        </div>
      )}
    </div>
  );
};

type SummaryPanelProps = Pick<
  DevToolbarProps,
  'route' | 'version' | 'codeowners' | 'rosId' | 'rosTeams' | 'links' | 'flags'
> & {
  metrics: readonly ToolbarMetric[];
  metricsSource: string;
  overridden: readonly TFlagItem[];
  onOpenFlags: () => void;
};

// The page's RoS team, by its RoS name (or, without one, its ID) linked to its RoS page, beside its
// Slack channel.
const RosTeam: FC<{
  id: number;
  team: { name: string; slack?: string } | undefined;
  rosUrl: string;
  slackUrl: string;
}> = ({ id, team, rosUrl, slackUrl }) => {
  const idLabel = formatLabel(labels.rosId, { id: id.toString() });
  return (
    <div className='flex gap-medium'>
      <Fact label={labels.rosTeam}>
        <Link href={`${rosUrl}/peoplehub/orgs/${id}`} isExternal size='Small'>
          {team?.name ?? idLabel}
        </Link>
        {team && <span className='text-caption-small content-muted'>{idLabel}</span>}
      </Fact>
      {team?.slack !== undefined && (
        <>
          <VerticalDivider />
          <Fact label={labels.slack}>
            <Link
              href={`${slackUrl}/app_redirect?channel=${encodeURIComponent(team.slack)}`}
              isExternal
              size='Small'>
              {`#${team.slack}`}
            </Link>
          </Fact>
        </>
      )}
    </div>
  );
};

const DEFAULT_GITHUB_URL = 'https://github.rbx.com';
const DEFAULT_ROS_URL = 'https://ros.rbx.com';
const DEFAULT_SLACK_URL = 'https://roblox.slack.com';

export const SummaryPanel: FC<SummaryPanelProps> = ({
  route,
  version,
  codeowners,
  rosId,
  rosTeams,
  links,
  metrics,
  metricsSource,
  flags,
  overridden,
  onOpenFlags,
}) => {
  const pendingId = useId();
  const {
    github = DEFAULT_GITHUB_URL,
    ros = DEFAULT_ROS_URL,
    slack = DEFAULT_SLACK_URL,
  } = links ?? {};
  const ownership = pageOwnership(route, codeowners);

  return (
    <div className='flex flex-col gap-large'>
      <div className='flex flex-col gap-small'>
        <div className='flex flex-col'>
          <SectionLabel>{labels.performance}</SectionLabel>
          <span className='text-caption-small content-muted'>{metricsSource}</span>
        </div>
        <div className='grid gap-small' style={threeColumns}>
          {metrics.map((metric) => (
            <MetricCard key={metric.name} metric={metric} />
          ))}
        </div>
      </div>
      <div className='flex gap-medium'>
        <Fact label={labels.version}>
          {version ? (
            <span style={monoStyle}>{version.slice(0, 7)}</span>
          ) : (
            <span className='content-muted'>{labels.versionUnknown}</span>
          )}
        </Fact>
        <VerticalDivider />
        <Fact label={labels.bundle} demo>
          {demoData.bundle}
        </Fact>
        <VerticalDivider />
        <Fact label={labels.experiments} demo>
          <StatusIndicator color='Success' size='Small' />
          <span>{formatLabel(labels.running, { count: demoData.experiments })}</span>
        </Fact>
      </div>
      {flags && flags.items.length > 0 && (
        <OverriddenFlags flags={flags} overridden={overridden} onOpenFlags={onOpenFlags} />
      )}
      {rosId !== undefined && (
        <RosTeam id={rosId} team={rosTeams?.[rosId]} rosUrl={ros} slackUrl={slack} />
      )}
      <div className='flex flex-col gap-xsmall'>
        <SectionLabel>{labels.codeowners}</SectionLabel>
        {ownership ? (
          <>
            <span className='flex flex-col text-body-small content-emphasis'>
              {ownership.rule?.owners.length
                ? ownership.rule.owners.map((owner) => {
                    // CODEOWNERS owners are `@org/team` or `@login`.
                    const [org, team] = owner.slice(1).split('/');
                    return (
                      <Link
                        key={owner}
                        href={team ? `${github}/orgs/${org}/teams/${team}` : `${github}/${org}`}
                        isExternal
                        size='Small'>
                        {owner}
                      </Link>
                    );
                  })
                : labels.ownershipUnavailable}
            </span>
            <span className='text-caption-small content-muted' style={monoStyle}>
              {ownership.sourcePath}
            </span>
            {ownership.rule && (
              <span className='flex items-center gap-xsmall text-caption-small content-muted'>
                <span>{labels.matchingRule}</span>
                <span style={monoStyle}>{ownership.rule.pattern}</span>
              </span>
            )}
          </>
        ) : (
          <span className='text-body-small content-muted'>{labels.ownershipUnavailable}</span>
        )}
      </div>
      <div className='flex flex-col gap-medium'>
        <Divider />
        <div className='flex gap-small'>
          {(
            [
              [labels.grafana, 'SoftEmphasis', true],
              [labels.tests, 'Standard', true],
              [labels.reportBug, 'Standard', false],
            ] as const
          ).map(([label, variant, external]) => (
            <span key={label} className='flex grow'>
              <Button
                size='Small'
                variant={variant}
                isDisabled
                aria-describedby={pendingId}
                className='width-full'>
                <span className='flex items-center gap-xsmall'>
                  <span>{label}</span>
                  {external && (
                    <Icon name='icon-regular-arrow-up-right-from-square' size='XSmall' />
                  )}
                </span>
              </Button>
            </span>
          ))}
        </div>
        {/* Visible rather than a tooltip: disabled buttons cannot take keyboard focus. */}
        <span id={pendingId} className='text-caption-small content-muted'>
          {labels.sourcePending}
        </span>
      </div>
    </div>
  );
};
