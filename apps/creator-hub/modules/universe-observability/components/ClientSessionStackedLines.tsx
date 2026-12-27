import type { FC } from 'react';
import { Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import type { FunnelProgress } from '../types/ClientSession';

export type StackedLine = {
  readonly text: string;
  readonly subtext?: string;
  readonly tooltipTitle: string;
  readonly tooltipDescription?: string;
};

export const toFunnelProgressLine = (progress: FunnelProgress): StackedLine => {
  const stepName = progress.stepName?.trim();
  const stepLabel =
    stepName === undefined || stepName === ''
      ? String(progress.step)
      : `${progress.step}. ${stepName}`;
  return {
    text: progress.funnelName,
    subtext: stepLabel,
    tooltipTitle: progress.funnelName,
    tooltipDescription: stepLabel,
  };
};

export const toPlainLine = (text: string): StackedLine => ({ text, tooltipTitle: text });

const truncatedLineClassName = 'block max-width-full min-width-0 text-no-wrap text-truncate-end';

type ClientSessionStackedLinesProps = {
  readonly lines: readonly StackedLine[];
};

const ClientSessionStackedLines: FC<ClientSessionStackedLinesProps> = ({ lines }) => {
  const seenCounts = new Map<string, number>();
  return (
    <span className='flex max-width-full min-width-0 flex-col items-end gap-small'>
      {lines.map(({ text, subtext, tooltipTitle, tooltipDescription }) => {
        const identity = subtext === undefined ? text : `${text}\n${subtext}`;
        const seenCount = seenCounts.get(identity) ?? 0;
        seenCounts.set(identity, seenCount + 1);
        return (
          <Tooltip
            key={`${seenCount}:${identity}`}
            position='top-center'
            title={tooltipTitle}
            description={tooltipDescription}>
            <TooltipTrigger className='flex max-width-full min-width-0 flex-col items-start cursor-help bg-none stroke-none padding-none text-align-x-left [font:inherit] [color:inherit]'>
              <span className={truncatedLineClassName}>{text}</span>
              {subtext !== undefined && (
                <span className={`${truncatedLineClassName} content-muted text-body-small`}>
                  {subtext}
                </span>
              )}
            </TooltipTrigger>
          </Tooltip>
        );
      })}
    </span>
  );
};

export default ClientSessionStackedLines;
