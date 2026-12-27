import type { FC } from 'react';
import { useId } from 'react';
import {
  clsx,
  EducationalTooltip,
  EducationalTooltipBody,
  EducationalTooltipContent,
  EducationalTooltipDescription,
  EducationalTooltipTrigger,
  Icon,
  IconButton,
  ListItem,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import type { TAudienceReachRequirementCopy } from '../hooks/useAudienceReachV3Copy';
import type { TAudienceReachRequirementStatus } from '../types/audienceReachV3';

type TAudienceReachRequirementRowProps = TAudienceReachRequirementCopy & {
  statusLabel: string;
};

const ICON_BY_STATUS = {
  Incomplete: 'icon-regular-circle',
  Complete: 'icon-regular-circle-check',
  Warning: 'icon-filled-triangle-exclamation',
} as const satisfies Record<TAudienceReachRequirementStatus, Parameters<typeof Icon>[0]['name']>;

const ICON_CLASS_BY_STATUS = {
  Incomplete: 'content-muted',
  Complete: 'content-system-success',
  Warning: 'content-system-warning',
} as const satisfies Record<TAudienceReachRequirementStatus, string>;

// ListItem hardcodes title/description colors, so completed rows remap them from the outside.
const COMPLETE_TEXT_CLASS_NAME =
  '[&_.content-emphasis]:content-default [&_.content-default]:content-muted';

type TStatusIconProps = {
  status: TAudienceReachRequirementStatus;
  statusLabel: string;
};

// ListItem's leading gap is fixed at gap-medium, so the extra padding widens it to Figma's 16px.
const StatusIcon: FC<TStatusIconProps> = ({ status, statusLabel }) => (
  <span className='flex padding-right-xsmall'>
    <Icon name={ICON_BY_STATUS[status]} size='Medium' className={ICON_CLASS_BY_STATUS[status]} />
    <VisuallyHidden>{statusLabel}</VisuallyHidden>
  </span>
);

// Figma centers the chevron on the row while the status icon stays top-aligned, which ListItem's
// single `alignment` can't express, so the chevron fills its column and centers itself.
const RequirementChevron: FC = () => (
  <span className='flex grow items-center padding-left-medium'>
    <Icon name='icon-regular-chevron-small-right' size='Medium' />
  </span>
);

// Foundation ListItem has no footer slot and only accepts string content, so rows with a footer or
// an info tooltip mirror its large, contained, top-aligned layout. The row action is a "stretched"
// button behind the content so the info button can sit beside it instead of nested inside it.
// TODO: switch back to ListItem once Foundation supports a footer slot.
const DetailedRequirementRow: FC<TAudienceReachRequirementRowProps> = ({
  title,
  description,
  footer,
  infoTooltip,
  infoTooltipLabel,
  status,
  onSelect,
  isDisabled = false,
  statusLabel,
}) => {
  const id = useId();
  const statusId = `${id}-status`;
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const footerId = `${id}-footer`;
  const canSelect = onSelect !== undefined && !isDisabled;

  return (
    <li className='[list-style:none]'>
      <div
        className={clsx(
          'relative flex gap-medium padding-x-xlarge',
          status === 'Complete' && COMPLETE_TEXT_CLASS_NAME,
          isDisabled && 'opacity-[0.5]',
        )}>
        {canSelect ? (
          // oxlint-disable-next-line react/forbid-elements -- Foundation's ListItem is the matching row control, but it can't render a footer or host the info button without nesting buttons, so this native button stretches behind the row content.
          <button
            type='button'
            onClick={onSelect}
            aria-labelledby={`${statusId} ${titleId}`}
            aria-describedby={
              [description ? descriptionId : undefined, footer ? footerId : undefined]
                .filter(Boolean)
                .join(' ') || undefined
            }
            className='absolute [inset:0] bg-none stroke-none clip cursor-pointer group/interactable focus-visible:outline-focus focus-visible:[outline-offset:calc(var(--stroke-thicker)*-1)]'>
            <div
              aria-hidden
              className='absolute inset-[0] transition-colors group-hover/interactable:bg-[var(--color-state-hover)] group-active/interactable:bg-[var(--color-state-press)]'
            />
          </button>
        ) : null}
        <div className='flex flex-col padding-y-large justify-start'>
          <span id={statusId}>
            <StatusIcon status={status} statusLabel={statusLabel} />
          </span>
        </div>
        <div className='flex fill clip-x padding-y-large gap-x-medium'>
          <div className='flex flex-col fill clip-x justify-center'>
            <div id={titleId} className='content-emphasis text-align-x-start text-title-medium'>
              {title}
            </div>
            <div className='content-default text-align-x-start padding-top-xsmall text-body-medium'>
              {description ? <span id={descriptionId}>{description}</span> : null}
              {infoTooltip && infoTooltipLabel && !isDisabled ? (
                <span className='relative inline-flex [z-index:1] [vertical-align:middle]'>
                  <EducationalTooltip>
                    <EducationalTooltipTrigger asChild>
                      <IconButton
                        icon='icon-regular-circle-i'
                        ariaLabel={infoTooltipLabel}
                        variant='Utility'
                        size='XSmall'
                      />
                    </EducationalTooltipTrigger>
                    <EducationalTooltipContent position='top-center' hasBeak>
                      <EducationalTooltipBody>
                        <EducationalTooltipDescription>{infoTooltip}</EducationalTooltipDescription>
                      </EducationalTooltipBody>
                    </EducationalTooltipContent>
                  </EducationalTooltip>
                </span>
              ) : null}
            </div>
            {footer ? (
              <div
                id={footerId}
                className='content-default text-align-x-start padding-top-xsmall text-body-small'>
                {footer}
              </div>
            ) : null}
          </div>
          {canSelect ? (
            <div className='flex flex-col'>
              <RequirementChevron />
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
};

const AudienceReachRequirementRow: FC<TAudienceReachRequirementRowProps> = (props) => {
  const {
    title,
    description,
    metadata,
    footer,
    infoTooltip,
    status,
    onSelect,
    isDisabled,
    statusLabel,
  } = props;

  if (footer !== undefined || infoTooltip !== undefined) {
    return <DetailedRequirementRow {...props} />;
  }

  const canSelect = onSelect !== undefined && isDisabled !== true;

  return (
    <ListItem
      isContained={false}
      size='Medium'
      alignment='Top'
      divider='None'
      title={title}
      metadata={metadata}
      description={description}
      onSelect={canSelect ? onSelect : undefined}
      className={clsx(
        status === 'Complete' && COMPLETE_TEXT_CLASS_NAME,
        isDisabled === true && 'opacity-[0.5]',
      )}
      leading={<StatusIcon status={status} statusLabel={statusLabel} />}
      trailing={canSelect ? <RequirementChevron /> : undefined}
    />
  );
};

export default AudienceReachRequirementRow;
