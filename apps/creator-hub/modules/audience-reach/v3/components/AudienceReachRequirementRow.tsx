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
  ListItemChevronTrailingAccessory,
  ListItemLeadingIcon,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import type { TAudienceReachRequirementCopy } from '../hooks/useAudienceReachV3Copy';
import type { TAudienceReachRequirementStatus } from '../types/audienceReachV3';

type TAudienceReachRequirementRowProps = TAudienceReachRequirementCopy & {
  divider: 'Full' | 'None';
  statusLabel: string;
};

const ICON_BY_STATUS = {
  Incomplete: 'icon-regular-circle',
  Complete: 'icon-filled-circle-check',
  Warning: 'icon-filled-triangle-exclamation',
} as const satisfies Record<
  TAudienceReachRequirementStatus,
  Parameters<typeof ListItemLeadingIcon>[0]['name']
>;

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
  // ListItem accessories read their size from ListItem context, so the custom row renders the
  // Large-size Icon they resolve to directly.
  isInListItem: boolean;
};

const StatusIcon: FC<TStatusIconProps> = ({ status, statusLabel, isInListItem }) => (
  <span>
    {isInListItem ? (
      <ListItemLeadingIcon name={ICON_BY_STATUS[status]} className={ICON_CLASS_BY_STATUS[status]} />
    ) : (
      <Icon name={ICON_BY_STATUS[status]} size='Large' className={ICON_CLASS_BY_STATUS[status]} />
    )}
    <VisuallyHidden>{statusLabel}</VisuallyHidden>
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
  statusLabel,
}) => {
  const id = useId();
  const statusId = `${id}-status`;
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const footerId = `${id}-footer`;

  return (
    <li className='[list-style:none]'>
      {/* ListItem's divider class is overridden by its own `stroke-none`, so its rows render without a
      visible divider; this row matches that rather than drawing one. */}
      <div
        className={clsx(
          'relative flex gap-medium padding-x-medium',
          status === 'Complete' && COMPLETE_TEXT_CLASS_NAME,
        )}>
        {onSelect ? (
          // oxlint-disable-next-line react/forbid-elements -- Foundation's ListItem is the matching row control, but it can't render a footer or host the info button without nesting buttons, so this native button stretches behind the row content.
          <button
            type='button'
            onClick={onSelect}
            aria-labelledby={`${statusId} ${titleId}`}
            aria-describedby={footer ? `${descriptionId} ${footerId}` : descriptionId}
            className='absolute [inset:0] bg-none stroke-none clip cursor-pointer group/interactable focus-visible:outline-focus focus-visible:[outline-offset:calc(var(--stroke-thicker)*-1)]'>
            <div
              aria-hidden
              className='absolute inset-[0] transition-colors group-hover/interactable:bg-[var(--color-state-hover)] group-active/interactable:bg-[var(--color-state-press)]'
            />
          </button>
        ) : null}
        <div className='flex flex-col padding-y-large justify-start'>
          <span id={statusId}>
            <StatusIcon status={status} statusLabel={statusLabel} isInListItem={false} />
          </span>
        </div>
        <div className='flex fill clip-x padding-y-large gap-x-medium'>
          <div className='flex flex-col fill clip-x justify-center'>
            <div id={titleId} className='content-emphasis text-align-x-start text-title-large'>
              {title}
            </div>
            <div className='content-default text-align-x-start padding-top-xsmall text-body-medium'>
              <span id={descriptionId}>{description}</span>
              {infoTooltip && infoTooltipLabel ? (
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
          {onSelect ? (
            <div className='flex flex-col justify-start'>
              <Icon name='icon-filled-chevron-large-right' size='Large' />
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
    divider,
    statusLabel,
  } = props;

  if (footer !== undefined || infoTooltip !== undefined) {
    return <DetailedRequirementRow {...props} />;
  }

  return (
    <ListItem
      isContained
      size='Large'
      alignment='Top'
      divider={divider}
      title={title}
      metadata={metadata}
      description={description}
      onSelect={onSelect}
      className={status === 'Complete' ? COMPLETE_TEXT_CLASS_NAME : undefined}
      leading={<StatusIcon status={status} statusLabel={statusLabel} isInListItem />}
      trailing={onSelect ? <ListItemChevronTrailingAccessory /> : undefined}
    />
  );
};

export default AudienceReachRequirementRow;
