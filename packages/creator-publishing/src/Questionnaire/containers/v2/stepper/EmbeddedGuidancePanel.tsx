import type { FunctionComponent, ReactNode } from 'react';
import React, { useEffect, useId, useMemo, useRef } from 'react';
import { Button, Divider } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import GuidanceViolatingWarning from '../../../components/GuidanceViolatingWarning';
import useMarkdownParser, { type MarkdownTextKind } from '../../../parser/useMarkdownParser';

export interface EmbeddedGuidancePanelProps {
  id: string;
  robloxGuidance: string;
  showViolationWarning: boolean;
  onDismissWarning: () => void;
}

const renderGuidanceText = (content: ReactNode, key: number, kind: MarkdownTextKind) => (
  <span
    key={key}
    className={
      kind === 'title' ? 'text-title-small content-emphasis' : 'text-body-small content-default'
    }>
    {content}
  </span>
);

/** The embedded layout's 320px guidance column, docked to the right of the steps. */
const EmbeddedGuidancePanel: FunctionComponent<EmbeddedGuidancePanelProps> = ({
  id,
  robloxGuidance,
  showViolationWarning,
  onDismissWarning,
}) => {
  const { translate } = useTranslation();
  const { parseText } = useMarkdownParser();
  const titleId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const renderedGuidance = useMemo(
    () => parseText(robloxGuidance, { includeLineBreaks: false, renderBody: renderGuidanceText }),
    [parseText, robloxGuidance],
  );

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [robloxGuidance, showViolationWarning]);

  return (
    <aside
      id={id}
      aria-labelledby={titleId}
      className='flex shrink-0 width-[320px] min-height-0'
      data-testid='embedded-guidance-panel'>
      <Divider orientation='vertical' />
      <div className='flex flex-col fill min-width-0 min-height-0 gap-medium padding-x-xxlarge'>
        <span id={titleId} className='shrink-0 text-title-large content-emphasis'>
          {translate('Label.RobloxGuidance')}
        </span>
        <div
          ref={bodyRef}
          className='flex flex-col fill min-height-0 gap-medium padding-bottom-xxlarge scroll-y text-body-small content-default [&_ul]:padding-left-xlarge'>
          {showViolationWarning ? (
            <>
              <GuidanceViolatingWarning />
              <Button
                variant='Standard'
                size='Small'
                className='self-start'
                onClick={onDismissWarning}>
                {translate('Action.Ok')}
              </Button>
            </>
          ) : (
            renderedGuidance
          )}
        </div>
      </div>
    </aside>
  );
};

export default EmbeddedGuidancePanel;
