import type { FunctionComponent } from 'react';
import React, { useEffect, useId, useMemo, useRef } from 'react';
import { Button, Divider, Icon, IconButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { HelpInfo } from '../../../clients/experienceQuestionnaire';
import GuidanceViolatingWarning from '../../../components/GuidanceViolatingWarning';
import useMarkdownParser from '../../../parser/useMarkdownParser';
import EmbeddedHelpInfoContent from './EmbeddedHelpInfoContent';
import renderGuidanceText from './renderGuidanceText';

export interface EmbeddedGuidancePanelProps {
  id: string;
  robloxGuidance: string;
  showViolationWarning: boolean;
  onDismissWarning: () => void;
  /** A View details link's help info, shown in place of the guidance and the warning. */
  helpInfo?: HelpInfo | null;
  /** Changes each time help info opens, so its tabs start over. */
  helpInfoKey?: number;
  /** Returns from the help info; without it, the help info has no Back. */
  onBack?: () => void;
}

// Clears the Manage Audience dialog's close button; Studio has none.
const TITLE_ROW_CLASS_NAME = 'shrink-0 padding-right-large [.studio-webview_&]:padding-right-none';

// Safari < 15 ignores preventScroll and scrolls the clipping row, the panel's parent; undo that.
const focusWithoutScroll = (element: HTMLElement | null, panel: HTMLElement | null) => {
  element?.focus({ preventScroll: true });
  if (panel?.parentElement) {
    panel.parentElement.scrollLeft = 0;
  }
};

/** The embedded layout's 320px guidance column, docked to the right of the steps. */
const EmbeddedGuidancePanel: FunctionComponent<EmbeddedGuidancePanelProps> = ({
  id,
  robloxGuidance,
  showViolationWarning,
  onDismissWarning,
  helpInfo,
  helpInfoKey,
  onBack,
}) => {
  const { translate } = useTranslation();
  const { parseText } = useMarkdownParser();
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const isReturningRef = useRef(false);
  const renderedGuidance = useMemo(
    () => parseText(robloxGuidance, { includeLineBreaks: false, renderBody: renderGuidanceText }),
    [parseText, robloxGuidance],
  );

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [robloxGuidance, showViolationWarning, helpInfo, helpInfoKey]);

  // Not modal, so it moves focus without trapping it. No scroll: in Studio the panel can open
  // clipped, before the WebView widens.
  useEffect(() => {
    if (helpInfo) {
      focusWithoutScroll(backRef.current ?? titleRef.current, panelRef.current);
    } else if (isReturningRef.current) {
      isReturningRef.current = false;
      focusWithoutScroll(titleRef.current, panelRef.current);
    }
  }, [helpInfo, helpInfoKey]);

  const handleBack = () => {
    isReturningRef.current = true;
    onBack?.();
  };

  const renderBody = () => {
    if (helpInfo) {
      return <EmbeddedHelpInfoContent key={helpInfoKey} helpInfo={helpInfo} />;
    }
    if (showViolationWarning) {
      return (
        <div className='flex flex-col grow justify-center items-center gap-medium text-align-x-center'>
          <div className='flex flex-col items-center gap-xsmall'>
            <Icon
              name='icon-filled-triangle-exclamation'
              size='XXLarge'
              className='content-system-alert'
            />
            <GuidanceViolatingWarning />
          </div>
          <Button
            variant='Standard'
            size='Small'
            className='min-width-1200'
            onClick={onDismissWarning}>
            {translate('Action.Ok')}
          </Button>
        </div>
      );
    }
    return renderedGuidance;
  };

  return (
    <aside
      ref={panelRef}
      id={id}
      aria-labelledby={titleId}
      className='flex shrink-0 width-[320px] min-height-0'
      data-testid='embedded-guidance-panel'>
      {/* Studio: fixed, so it runs past the WebView's padding to the window's top and bottom. */}
      <Divider
        orientation='vertical'
        className='[.studio-webview_&]:fixed [.studio-webview_&]:top-[0px] [.studio-webview_&]:bottom-[0px]'
      />
      <div className='flex flex-col fill min-width-0 min-height-0 gap-medium padding-x-xxlarge'>
        {helpInfo ? (
          <div className={`${TITLE_ROW_CLASS_NAME} flex items-center gap-small`}>
            {onBack && (
              // XSmall fits the clipped row; pulled in so the chevron sits on the inset.
              <IconButton
                ref={backRef}
                icon='icon-regular-chevron-small-left'
                ariaLabel={translate('Button.Back')}
                variant='Utility'
                size='XSmall'
                className='shrink-0 margin-x-[-4px]'
                onClick={handleBack}
              />
            )}
            <span
              ref={titleRef}
              id={titleId}
              tabIndex={-1}
              className='text-title-large content-emphasis outline-none'>
              {helpInfo.title?.length ? helpInfo.title : translate('Label.RobloxGuidance')}
            </span>
          </div>
        ) : (
          <span
            ref={titleRef}
            id={titleId}
            tabIndex={-1}
            className={`${TITLE_ROW_CLASS_NAME} text-title-large content-emphasis outline-none`}>
            {translate('Label.RobloxGuidance')}
          </span>
        )}
        <div
          ref={bodyRef}
          className='flex flex-col fill min-height-0 gap-medium padding-bottom-xxlarge scroll-y text-body-small content-default [&_ul]:padding-left-xlarge'>
          {renderBody()}
        </div>
      </div>
    </aside>
  );
};

export default EmbeddedGuidancePanel;
