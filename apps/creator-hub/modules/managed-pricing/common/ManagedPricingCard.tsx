import NextLink from 'next/link';
import type { TBadgeProps, TIconProps } from '@rbx/foundation-ui';
import { Badge, Button, clsx, Icon, Skeleton } from '@rbx/foundation-ui';
import { Tooltip } from '@modules/monetization-shared/tooltip';

type BadgeProps =
  | { badgeProps?: TBadgeProps; badge?: never }
  | { badgeProps?: never; badge: React.ReactElement };

type InteractionProps = { href?: string; tooltip?: never } | { href?: never; tooltip?: string };

type Props = BadgeProps &
  InteractionProps & {
    label: string;
    content: string;
    icon?: TIconProps;
    hint?: React.ReactNode;
    className?: string;
    loading?: boolean;
  };

const outerContainerClassName = 'bg-surface-100 !padding-large radius-medium';
// Button comes with custom styling, some if which needs to be overridden
const buttonOverrideClassName = 'height-min !justify-start [&_span_span]:padding-y-none';
const innerContainerClassName = 'inline-flex flex-col';

function ManagedPricingCard({
  label,
  content,
  icon,
  badgeProps,
  badge,
  hint,
  tooltip,
  className,
  href,
  loading,
}: Props) {
  if (loading) {
    return (
      <div className={clsx(outerContainerClassName, innerContainerClassName, className)}>
        <Skeleton variant='Text' height={14} width={140} className='padding-bottom-medium' />
        <Skeleton variant='Rectangle' height={28} width={badgeProps || badge ? 180 : 120} />
        {hint && <Skeleton variant='Text' height={20} width={160} />}
      </div>
    );
  }

  const cardContent = (
    <>
      <div className='flex items-center gap-xsmall padding-bottom-medium'>
        <span className='text-title-medium content-default'>{label}</span>
        {href && <Icon size='Small' name='icon-filled-chevron-small-right' />}
        {tooltip && (
          <Tooltip
            title={label}
            description={tooltip}
            position='top-center'
            contentClassName='text-wrap'>
            <Icon name='icon-regular-circle-i' size='Small' />
          </Tooltip>
        )}
      </div>

      <div className='flex items-center gap-small'>
        {icon && <Icon size='Large' {...icon} />}
        <span className='text-heading-medium content-emphasis'>{content}</span>
        {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- badge is typed ReactElement; the rule can't resolve props through the Props intersection */}
        {badgeProps ? <Badge {...badgeProps} /> : badge}
      </div>
      {typeof hint === 'string' && hint ? (
        // Need to override the padding in case of various styling overrides (buttons/links). Really should revisit that behavior...
        <span className='text-body-small content-default !padding-y-xsmall'>{hint}</span>
      ) : null}
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- hint is an object (an element) here, never text */}
      {typeof hint === 'object' && hint ? hint : null}
    </>
  );

  if (href) {
    // Wrap with a button to get button semantics like hover and focus states
    return (
      <Button asChild className={clsx(outerContainerClassName, buttonOverrideClassName, className)}>
        <NextLink href={href}>
          <div className={innerContainerClassName}>{cardContent}</div>
        </NextLink>
      </Button>
    );
  }

  return (
    <div className={clsx(outerContainerClassName, innerContainerClassName, className)}>
      {cardContent}
    </div>
  );
}

export default ManagedPricingCard;
