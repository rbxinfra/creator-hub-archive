import { memo, useId, useRef } from 'react';
import NextLink from 'next/link';
import { Alert, Button, Link, type TAlertSeverity, type TButtonProps } from '@rbx/foundation-ui';
import { useTranslation, type UseTranslationResult } from '@rbx/intl';
import useImpressionObserver from '@modules/charts-generic/charts/hooks/useImpressionObserver';

const noop = () => {};

type ItemTitleProps =
  | { titleKey: string; title?: never }
  | { title: React.ReactNode; titleKey?: never };

type ItemDescriptionProps =
  | { descriptionKey?: string; description?: never }
  | { description?: React.ReactNode; descriptionKey?: never };

type ItemActionProps =
  | { action?: React.ReactNode; actionProps?: never; onDismiss?: () => void }
  | { actionProps?: TButtonProps; action?: never; onDismiss?: () => void };

type ItemImpressionProps = {
  /** Called once per mount after the item has been sustainably visible. */
  onImpression?: () => void;
};

export type FeedbackAlertGroupItem = ItemTitleProps &
  ItemDescriptionProps &
  ItemActionProps &
  ItemImpressionProps;

export type FeedbackAlertGroupProps = {
  /** Title of the alert group when multiple items are present. */
  title?: string;
  /** Items to display in the alert group. */
  items: FeedbackAlertGroupItem[];
  /** Severity of the alert group. @see {@link TAlertSeverity} */
  severity?: TAlertSeverity;
  /** Aria label for the dismiss icon. */
  dismissIconAriaLabel?: string;
};

function ItemAction(props: TButtonProps) {
  // Note: we are intentionally overriding and rendering Next.js Links for client-side routing here.
  // TODO(@jeminpark): consider lifting button up to general component to override in Creator Hub
  if (props.asChild || props.isDisabled || props.isLoading || props.icon !== undefined) {
    return <Button size='Small' variant='Standard' {...props} />;
  }

  if (props.as === 'a') {
    // Need to destructure this in order to strictly type buttons
    const {
      as: _as,
      href,
      children,
      variant: _buttonVariant,
      size: _buttonSize,
      isDisabled: _isDisabled,
      isLoading: _isLoading,
      icon: _icon,
      ...linkRest
    } = props;

    return (
      <Link asChild size='Medium' variant='Standalone' underline='always'>
        <NextLink href={href ?? ''} {...linkRest}>
          {children}
        </NextLink>
      </Link>
    );
  }

  return <Button size='Small' variant='Standard' {...props} />;
}

/** Helper for getting the nodes for an alert item. */
function getAlertItemNodes(
  item: FeedbackAlertGroupItem,
  translate: UseTranslationResult['translate'],
) {
  const titleNode = item.titleKey !== undefined ? translate(item.titleKey) : item.title;

  const descriptionNode =
    item.descriptionKey !== undefined ? translate(item.descriptionKey) : item.description;

  const actionNode =
    item.actionProps !== undefined ? <ItemAction {...item.actionProps} /> : item.action;

  return { titleNode, descriptionNode, actionNode } as const;
}

type FeedbackAlertGroupItemAlertProps = {
  item: FeedbackAlertGroupItem;
  severity: TAlertSeverity;
  dismissIconAriaLabel: string;
  isGrouped?: boolean;
};

function FeedbackAlertGroupItemAlert({
  item,
  severity,
  dismissIconAriaLabel,
  isGrouped = false,
}: FeedbackAlertGroupItemAlertProps) {
  const { translate } = useTranslation();
  const { titleNode, descriptionNode, actionNode } = getAlertItemNodes(item, translate);

  const alertRef = useRef<HTMLDivElement>(null);
  useImpressionObserver(alertRef, item.onImpression ?? noop);

  const dismissProps =
    item.onDismiss === undefined
      ? ({ hasCloseAffordance: false } as const)
      : ({
          hasCloseAffordance: true,
          closeLabel: dismissIconAriaLabel,
          onDismiss: item.onDismiss,
        } as const);

  return (
    <Alert
      ref={alertRef}
      variant='Feedback'
      severity={severity}
      className={
        isGrouped ? '![border-width:0] radius-none [&>div:first-child]:radius-none' : undefined
      }
      {...dismissProps}>
      <div className='flex width-full items-start gap-medium'>
        <div className='flex flex-col gap-xsmall grow-1 min-width-0 basis-0'>
          <span className='text-label-medium content-emphasis'>{titleNode}</span>
          {descriptionNode != null && (
            <span className='text-body-medium content-default'>{descriptionNode}</span>
          )}
        </div>
        {actionNode != null && <div className='shrink-0'>{actionNode}</div>}
      </div>
    </Alert>
  );
}

function GroupedAlertItem({
  item,
  severity,
  dismissIconAriaLabel,
}: FeedbackAlertGroupItemAlertProps) {
  return (
    <div className='[&:not(:last-child)]:stroke-emphasis [&:not(:last-child)]:[border-bottom-style:solid] [&:not(:last-child)]:[border-bottom-width:var(--stroke-standard)]'>
      <FeedbackAlertGroupItemAlert
        item={item}
        severity={severity}
        dismissIconAriaLabel={dismissIconAriaLabel}
        isGrouped
      />
    </div>
  );
}

const GROUP_STROKE_CLASS_BY_SEVERITY: Record<TAlertSeverity, string> = {
  Info: 'stroke-emphasis',
  Warning: 'stroke-system-warning',
  Success: 'stroke-emphasis',
  Error: 'stroke-system-alert',
};

/**
 * Feedback alert for displaying one or more related items.
 */
function FeedbackAlertGroup({
  title,
  items,
  severity = 'Info',
  dismissIconAriaLabel,
}: FeedbackAlertGroupProps) {
  const { translate } = useTranslation();

  const id = useId();

  if (items.length === 0) {
    return null;
  }

  const closeLabel = dismissIconAriaLabel ?? translate('Action.Dismiss');

  if (items.length === 1) {
    return (
      <FeedbackAlertGroupItemAlert
        item={items[0]}
        severity={severity}
        dismissIconAriaLabel={closeLabel}
      />
    );
  }

  const groupTitle =
    title ?? translate('Heading.AlertCountMultiple', { alertCount: items.length.toString() });

  return (
    <section
      aria-label={groupTitle}
      className={`clip radius-medium stroke-standard ${GROUP_STROKE_CLASS_BY_SEVERITY[severity]}`}>
      {items.map((item, index) => (
        <GroupedAlertItem
          // oxlint-disable-next-line react/no-array-index-key -- using exclusive id, ordering should be stable
          key={`${id}-item-${index}`}
          item={item}
          severity={severity}
          dismissIconAriaLabel={closeLabel}
        />
      ))}
    </section>
  );
}

export default memo(FeedbackAlertGroup);
