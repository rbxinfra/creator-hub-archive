import { memo, useCallback, useId, useState } from 'react';
import NextLink from 'next/link';
import {
  Alert,
  Button,
  Link,
  type TAlertSeverity,
  type TButtonProps,
  type TFeedbackBannerVariant,
} from '@rbx/foundation-ui';
import { useTranslation, type UseTranslationResult } from '@rbx/intl';

type ItemTitleProps =
  | { titleKey: string; title?: never }
  | { title: React.ReactNode; titleKey?: never };

type ItemDescriptionProps =
  | { descriptionKey?: string; description?: never }
  | { description?: React.ReactNode; descriptionKey?: never };

type ItemActionProps =
  | { action?: React.ReactNode; actionProps?: never }
  | { actionProps?: TButtonProps; action?: never };

export type MultiFeedbackBannerItem = ItemTitleProps & ItemDescriptionProps & ItemActionProps;

export type MultiFeedbackBannerProps = {
  /** Title of the banner when multiple items are present. */
  title?: string;
  /** Items to display in the banner. */
  items: MultiFeedbackBannerItem[];
  /** Severity of the banner. @see {@link TAlertSeverity} */
  severity?: TAlertSeverity;
  /** Legacy FeedbackBanner variant, retained for backwards compatibility and intentionally ignored. */
  variant?: TFeedbackBannerVariant;
  /** Aria label for the dismiss icon. */
  dismissIconAriaLabel?: string;
  /** Dismisses a single-item banner or enables local dismissal for grouped items. */
  onDismiss?: () => void;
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

/** Helper for getting the nodes for a banner item. */
function getBannerItemNodes(
  item: MultiFeedbackBannerItem,
  translate: UseTranslationResult['translate'],
) {
  const titleNode = item.titleKey !== undefined ? translate(item.titleKey) : item.title;

  const descriptionNode =
    item.descriptionKey !== undefined ? translate(item.descriptionKey) : item.description;

  const actionNode =
    item.actionProps !== undefined ? <ItemAction {...item.actionProps} /> : item.action;

  return { titleNode, descriptionNode, actionNode } as const;
}

type MultiFeedbackBannerItemAlertProps = {
  item: MultiFeedbackBannerItem;
  severity: TAlertSeverity;
  dismissIconAriaLabel: string;
  onDismiss?: () => void;
  isGrouped?: boolean;
};

function MultiFeedbackBannerItemAlert({
  item,
  severity,
  dismissIconAriaLabel,
  onDismiss,
  isGrouped = false,
}: MultiFeedbackBannerItemAlertProps) {
  const { translate } = useTranslation();
  const { titleNode, descriptionNode, actionNode } = getBannerItemNodes(item, translate);

  const dismissProps =
    onDismiss === undefined
      ? ({ hasCloseAffordance: false } as const)
      : ({
          hasCloseAffordance: true,
          closeLabel: dismissIconAriaLabel,
          onDismiss,
        } as const);

  return (
    <Alert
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

type GroupedBannerItemProps = MultiFeedbackBannerItemAlertProps & {
  onDismissItem?: (item: MultiFeedbackBannerItem) => void;
};

function GroupedBannerItem({
  item,
  severity,
  dismissIconAriaLabel,
  onDismissItem,
}: GroupedBannerItemProps) {
  const handleDismiss = useCallback(() => {
    onDismissItem?.(item);
  }, [item, onDismissItem]);

  return (
    <div className='[&:not(:last-child)]:stroke-emphasis [&:not(:last-child)]:[border-bottom-style:solid] [&:not(:last-child)]:[border-bottom-width:var(--stroke-standard)]'>
      <MultiFeedbackBannerItemAlert
        item={item}
        severity={severity}
        dismissIconAriaLabel={dismissIconAriaLabel}
        onDismiss={onDismissItem === undefined ? undefined : handleDismiss}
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
function MultiFeedbackBanner({
  title,
  items,
  severity = 'Info',
  dismissIconAriaLabel,
  onDismiss,
}: MultiFeedbackBannerProps) {
  const { translate } = useTranslation();

  const id = useId();
  // TODO: Revisit local dismissal when item-level persistence is available.
  const [dismissedItems, setDismissedItems] = useState<ReadonlySet<MultiFeedbackBannerItem>>(
    () => new Set(),
  );
  const handleDismissItem = useCallback((item: MultiFeedbackBannerItem) => {
    setDismissedItems((current) => new Set(current).add(item));
  }, []);

  if (items.length === 0) {
    return null;
  }

  const closeLabel = dismissIconAriaLabel ?? translate('Action.Dismiss');

  if (items.length === 1) {
    return (
      <MultiFeedbackBannerItemAlert
        item={items[0]}
        severity={severity}
        dismissIconAriaLabel={closeLabel}
        onDismiss={onDismiss}
      />
    );
  }

  const visibleItems = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !dismissedItems.has(item));

  if (visibleItems.length === 0) {
    return null;
  }

  const bannerTitle =
    title ??
    translate('Heading.AlertCountMultiple', { alertCount: visibleItems.length.toString() });

  return (
    <section
      aria-label={bannerTitle}
      className={`clip radius-medium stroke-standard ${GROUP_STROKE_CLASS_BY_SEVERITY[severity]}`}>
      {visibleItems.map(({ item, index }) => (
        <GroupedBannerItem
          // oxlint-disable-next-line react/no-array-index-key -- using exclusive id, ordering should be stable
          key={`${id}-item-${index}`}
          item={item}
          severity={severity}
          dismissIconAriaLabel={closeLabel}
          onDismissItem={onDismiss === undefined ? undefined : handleDismissItem}
        />
      ))}
    </section>
  );
}

export default memo(MultiFeedbackBanner);
