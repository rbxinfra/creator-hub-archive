import {
  Badge,
  StatusBadge,
  type TBadgeVariant,
  type TBadgeSize,
  type TStatusBadgeVariant,
  type TStatusBadgeSize,
} from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import type { ManagedPricingEvent } from '../types';

const STATUS_LABEL_KEYS = {
  Upcoming: 'Label.Upcoming',
  Active: 'Label.InProgress',
  Completed: 'Label.Completed',
  Cancelled: 'Label.Cancelled',
  Failed: 'Label.Failed',
  Rescheduled: 'Label.Rescheduled',
} satisfies Record<ManagedPricingEvent['status'], `Label.${string}`>;

const BADGE_VARIANTS = {
  Upcoming: 'Contrast',
  Active: 'Success',
  Completed: 'Neutral',
  Cancelled: 'Neutral',
  Failed: 'Alert',
  Rescheduled: 'Neutral',
} satisfies Record<ManagedPricingEvent['status'], TBadgeVariant>;

const STATUS_BADGE_VARIANTS: Record<ManagedPricingEvent['status'], TStatusBadgeVariant> = {
  Upcoming: 'Standard',
  Active: 'Success',
  Completed: 'Standard',
  Cancelled: 'Standard',
  Failed: 'Alert',
  Rescheduled: 'Standard',
} satisfies Record<ManagedPricingEvent['status'], TStatusBadgeVariant>;

type SharedProps = Pick<ManagedPricingEvent, 'status'> & {
  className?: string;
  label?: string;
};

type Props = SharedProps &
  (
    | {
        type: 'StatusBadge';
        /** Override for the default status badge variant. */
        variant?: TStatusBadgeVariant;
        size?: TStatusBadgeSize;
      }
    | {
        type?: 'Badge';
        /** Override for the default badge variant. */
        variant?: TBadgeVariant;
        size?: TBadgeSize;
      }
  );

function EventStatusBadge(props: Props) {
  const { status, className } = props;
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ManagedPricing);

  if (props.type === 'StatusBadge') {
    return (
      <StatusBadge
        variant={props.variant ?? STATUS_BADGE_VARIANTS[status]}
        label={props.label ?? translate(STATUS_LABEL_KEYS[status])}
        size={props.size}
        className={className}
      />
    );
  }

  return (
    <Badge
      variant={props.variant ?? BADGE_VARIANTS[status]}
      label={props.label ?? translate(STATUS_LABEL_KEYS[status])}
      size={props.size}
      className={className}
    />
  );
}

export default EventStatusBadge;
